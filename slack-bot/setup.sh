#!/usr/bin/env bash
# Sets up your own Slack bot for T3 Code. Needs a zumper/t3code build from 2026-12-09 or later.
#
#   setup.sh [folder]   Install the workflow for agents that work in <folder>, then print the URL
#                       to send to the Slack admin. Run it again to update the workflow.
#   setup.sh --secrets  Save the bot token and signing secret the admin sends you, plus your
#                       Slack member ID.
# jq filters name $ENV values on purpose, so they stay single-quoted.
# shellcheck disable=SC2016
set -euo pipefail

RAW="https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot"
T3_HOME="${T3CODE_HOME:-$HOME/.t3}"
SECRETS="$T3_HOME/userdata/secrets"
WORKFLOW="$T3_HOME/workflows/slack-bot.ts"
CONFIG_DIR="$HOME/.config/t3-slack-bot"
CONFIG="$CONFIG_DIR/config.json"

say() { printf '%s\n' "$*"; }
die() {
  printf 'setup: %s\n' "$*" >&2
  exit 1
}
for tool in t3 jq curl; do
  command -v "$tool" >/dev/null || die "$tool is not installed."
done

# Writes the config through jq, so values are escaped and never pass through argv.
write_config() {
  mkdir -p "$CONFIG_DIR"
  chmod 700 "$CONFIG_DIR"
  local tmp
  tmp="$(mktemp "$CONFIG_DIR/.config.XXXXXX")"
  chmod 600 "$tmp"
  if [[ -f "$CONFIG" ]]; then jq "$1" "$CONFIG" >"$tmp"; else jq -n "{} | $1" >"$tmp"; fi
  mv "$tmp" "$CONFIG"
}

# Slack checks a request URL by sending a challenge it expects back. The workflow answers it
# without any secrets, so this proves T3 Connect, the fork build and the workflow all work.
answers_challenge() {
  local reply
  reply="$(curl -s --max-time 20 -X POST -H 'content-type: application/json' \
    --data '{"type":"url_verification","challenge":"t3-slack-bot-setup"}' "$1" || true)"
  [[ "$reply" == "t3-slack-bot-setup" ]]
}

install() {
  local folder="${1:-}"
  if [[ -z "$folder" && -f "$CONFIG" ]]; then folder="$(jq -r '.project // ""' "$CONFIG")"; fi
  if [[ -z "$folder" ]]; then
    local default=""
    [[ -d "$HOME/src/zumper" ]] && default="$HOME/src/zumper"
    read -rp "Folder the bot's agents work in${default:+ [$default]}: " folder
    folder="${folder:-$default}"
  fi
  folder="${folder/#\~/$HOME}"
  [[ -d "$folder" ]] || die "$folder is not a folder."
  folder="$(cd "$folder" && pwd)"

  local relay tunnel key
  relay="$(cat "$SECRETS/cloud-relay-url.bin" 2>/dev/null || true)"
  tunnel="$(jq -r '.tunnelName // ""' "$SECRETS/cloud-endpoint-runtime-config.bin" 2>/dev/null || true)"
  key="${tunnel##*-}"
  if [[ -z "$relay" || ! "$key" =~ ^[0-9a-f]{16}$ ]]; then
    die "T3 Connect is not set up on this machine. Run \`t3 connect\`, then run this again."
  fi

  local source tmp
  tmp="$(mktemp "${TMPDIR:-/tmp}/slack-bot.XXXXXX")"
  source="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)/slack-bot.ts"
  if [[ -f "$source" ]]; then
    cp "$source" "$tmp"
  else
    curl -fsSL "$RAW/slack-bot.ts" -o "$tmp" || die "Could not download the workflow."
  fi
  mkdir -p "$(dirname "$WORKFLOW")"
  mv "$tmp" "$WORKFLOW"
  chmod 644 "$WORKFLOW"
  say "Installed the workflow at $WORKFLOW"

  FOLDER="$folder" write_config '.project = $ENV.FOLDER
    | .botToken = (.botToken // "") | .signingSecret = (.signingSecret // "")
    | .ownerUserId = (.ownerUserId // "")'
  say "Agents will work in $folder (config: $CONFIG)"

  local added
  if added="$(t3 project add "$folder" 2>&1)"; then
    say "$added"
  elif [[ "$added" != *"lready"* ]]; then
    die "Could not add $folder as a T3 project: $added"
  fi

  local path=""
  for _ in $(seq 1 20); do
    path="$(t3 workflow hooks --json 2>/dev/null |
      jq -r '.[] | select(.workflow == "slack-bot" and .name == "slack") | .path' || true)"
    [[ -n "$path" ]] && break
    sleep 1
  done
  if [[ "$path" != /api/hooks/* ]]; then
    die "T3 did not load the workflow. Check that T3 is running, that Settings → Labs → Workflows is on, and that T3 is the zumper/t3code build from 2026-12-09 or later. T3 shows the workflow's own errors on its page under Workflows."
  fi
  local url="$relay/v1/hooks/$key/${path#/api/hooks/}"

  answers_challenge "$url" ||
    die "The URL did not answer Slack's check. T3 needs the zumper/t3code build from 2026-12-09 or later, and T3 Connect must be online."

  if [[ "$(cat "$SECRETS/cloud-hold-webhooks-while-offline.bin" 2>/dev/null)" != "true" ]]; then
    say ""
    say "Turn on Settings → Hold webhooks while offline, so mentions wait while this machine sleeps."
  fi
  say ""
  say "Send this URL to your Slack admin and ask for a bot:"
  say ""
  say "  $url"
  if command -v pbcopy >/dev/null; then
    printf '%s' "$url" | pbcopy
    say "(Copied to the clipboard.)"
  fi
  say ""
  say "When they send the bot token and signing secret, run this again with --secrets."
}

slack_api() {
  curl -s --max-time 20 -K - "https://slack.com/api/$1" <<<"header = \"Authorization: Bearer $2\""
}

secrets() {
  [[ -f "$CONFIG" && -f "$WORKFLOW" ]] || die "Run this without --secrets first."
  local token secret member
  read -rsp "Bot token (xoxb-…): " token
  say ""
  [[ "$token" == xoxb-* ]] || die "A bot token starts with xoxb-."
  read -rsp "Signing secret: " secret
  say ""
  [[ "$secret" =~ ^[0-9A-Za-z]{20,}$ ]] || die "That doesn't look like a signing secret."
  read -rp "Your Slack member ID (your profile → ⋯ → Copy member ID): " member
  [[ "$member" =~ ^[UW][A-Z0-9]+$ ]] || die "A member ID looks like U012AB3CD."

  local auth bot owner
  auth="$(slack_api auth.test "$token")"
  [[ "$(jq -r .ok <<<"$auth")" == "true" ]] ||
    die "Slack rejected the token: $(jq -r '.error // "no answer"' <<<"$auth")"
  bot="$(jq -r .user <<<"$auth")"
  owner="$(curl -s --max-time 20 -K - "https://slack.com/api/users.info?user=$member" \
    <<<"header = \"Authorization: Bearer $token\"" | jq -r '.user.real_name // empty')"
  [[ -n "$owner" ]] || die "Slack has no member $member."

  TOKEN="$token" SECRET="$secret" MEMBER="$member" write_config \
    '.botToken = $ENV.TOKEN | .signingSecret = $ENV.SECRET | .ownerUserId = $ENV.MEMBER'
  say ""
  say "Saved. @$bot is yours ($owner): your own mentions start right away, and anyone else's"
  say "wait for your approval in T3."
  say ""
  say "Next: invite the bot to a channel with /invite @$bot, then tag it in a thread."
}

case "${1:-}" in
  --secrets) secrets ;;
  -h | --help) say "Usage: setup.sh [folder] | setup.sh --secrets (see the README next to it)" ;;
  *) install "${1:-}" ;;
esac
