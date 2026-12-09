#!/usr/bin/env bash
# For the Slack admin: makes a teammate's bot from the code their setup.sh gave them.
#
#   new-bot.sh '<code>'
#
# It prints the app manifest, waits while you create and install the app, then sends the bot
# token and signing secret, encrypted, straight to the teammate's T3.
# jq filters name $ENV values on purpose, so they stay single-quoted.
# shellcheck disable=SC2016
set -euo pipefail

RAW="https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot"
SLACK_API="${SLACK_API:-https://slack.com/api}" # Overridable only for testing.

say() { printf '%s\n' "$*" >&2; }
die() {
  printf 'new-bot: %s\n' "$*" >&2
  exit 1
}
for tool in jq curl openssl; do
  command -v "$tool" >/dev/null || die "$tool is not installed."
done
[[ $# -eq 1 ]] || die "usage: new-bot.sh '<code from the teammate's setup.sh>'"

request="$(printf '%s' "$1" | tr -d ' \n' | jq -Rr '@base64d | fromjson | tojson' 2>/dev/null)" ||
  die "That code is cut off or changed. Ask them to send it again."
field() { jq -r --arg f "$1" '.[$f] // ""' <<<"$request"; }
[[ "$(field v)" == 1 ]] || die "That code is from a different version of setup.sh."
name="$(field name)"
handle="$(field handle)"
owner="$(field owner)"
url="$(field url)"
key="$(field key)"
[[ "$name" =~ ^[A-Za-z][A-Za-z.\'-]{0,23}$ ]] || die "The code has an odd name: $name"
[[ "$handle" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$ ]] || die "The code has an odd @name: $handle"
[[ "$owner" =~ ^[UW][A-Z0-9]+$ ]] || die "The code has an odd member ID: $owner"
[[ "$url" =~ ^https://[^/]+/v1/hooks/[0-9a-f]{16}/wf-slack-bot\.slack/[^/]+$ ]] ||
  die "The code has an odd URL: $url"
[[ "$key" == "-----BEGIN PUBLIC KEY-----"* ]] || die "The code has no key."

# Slack checks the URL when the app is created; this is the same check.
reply="$(curl -s --max-time 20 -X POST -H 'content-type: application/json' \
  --data '{"type":"url_verification","challenge":"t3-slack-bot-new"}' "$url" || true)"
[[ "$reply" == "t3-slack-bot-new" ]] ||
  die "$name's T3 didn't answer. It must be running and online; try again later."

# JSON pastes into either tab of Slack's manifest editor (YAML reads JSON). The Messages tab is on
# so the bot can DM its owner once it's set up; it's read-only, so people can't write back.
template="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)/manifest.json"
if [[ -f "$template" ]]; then
  template="$(cat "$template")"
else
  template="$(curl -fsSL "$RAW/manifest.json")" || die "Could not download the manifest template."
fi
manifest="$(jq --arg name "$name" --arg handle "$handle" --arg url "$url" '
  .display_information.name = "\($name)'"'"'s T3 bot"
  | .display_information.description = "Tag me in a thread and \($name)'"'"'s T3 Code picks it up."
  | .features.bot_user.display_name = $handle
  | .settings.event_subscriptions.request_url = $url' <<<"$template")" ||
  die "Could not fill in the manifest."

printf '%s\n' "$manifest"
copied=""
if command -v pbcopy >/dev/null; then
  printf '%s\n' "$manifest" | pbcopy
  copied=" (it's on your clipboard)"
fi
say ""
say "Make @$handle for $name:"
say "  1. https://api.slack.com/apps → Create New App → From a manifest → the workspace → paste"
say "     the manifest above$copied → Create."
say "  2. Install App → Install to Workspace → Allow."
say ""

slack_api() { # slack_api <method> <token> [name=value…], form-encoded; the token stays out of argv
  local method="$1" token="$2"
  shift 2
  local args=()
  for arg in "$@"; do args+=(--data-urlencode "$arg"); done
  curl -s --max-time 20 -K - ${args[@]+"${args[@]}"} "$SLACK_API/$method" \
    <<<"header = \"Authorization: Bearer $token\""
}

read -rsp "Paste the Bot User OAuth Token (xoxb-…, on the Install App page): " token
say ""
[[ "$token" == xoxb-* ]] || die "A bot token starts with xoxb-."
auth="$(slack_api auth.test "$token")"
[[ "$(jq -r .ok <<<"$auth")" == true ]] ||
  die "Slack rejected the token: $(jq -r '.error // "no answer"' <<<"$auth")"
read -rsp "Paste the Signing Secret (Basic Information → App Credentials → Show): " secret
say ""
[[ "$secret" =~ ^[0-9A-Za-z]{20,}$ ]] || die "That doesn't look like a signing secret."
person="$(slack_api users.info "$token" "user=$owner" | jq -r '.user.real_name // empty')"
[[ -n "$person" ]] || die "Slack has no member $owner, the member ID $name gave."

key_file="$(mktemp "${TMPDIR:-/tmp}/slack-bot-key.XXXXXX")"
trap 'rm -f "$key_file"' EXIT
printf '%s\n' "$key" >"$key_file"
sealed="$(TOKEN="$token" SECRET="$secret" jq -nc '{botToken: $ENV.TOKEN, signingSecret: $ENV.SECRET}' |
  openssl pkeyutl -encrypt -pubin -inkey "$key_file" -pkeyopt rsa_padding_mode:oaep |
  openssl base64 -A)" || die "Could not encrypt the secrets."
status="$(jq -nc --arg sealed "$sealed" '{type: "t3_slack_bot_setup", secrets: $sealed}' |
  curl -s --max-time 30 -o /dev/null -w '%{http_code}' -X POST \
    -H 'content-type: application/json' --data-binary @- "$url" || true)"
[[ "$status" == 2* ]] ||
  die "$name's T3 didn't take the secrets (HTTP $status). Run this again with the same code; the app you made can stay."

say ""
say "Done. @$(jq -r .user <<<"$auth") belongs to $person. Their T3 saves the secrets and the bot DMs"
say "them when it's ready."
