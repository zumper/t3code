#!/usr/bin/env bash
# For the Slack admin: prints the Slack app manifest for a teammate's bot.
#
#   new-bot.sh "<First name>" <URL from their setup.sh>
set -euo pipefail

RAW="https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot"

die() {
  printf 'new-bot: %s\n' "$*" >&2
  exit 1
}
[[ $# -eq 2 ]] || die 'usage: new-bot.sh "<First name>" <URL from their setup.sh>'
name="$1"
url="$2"
[[ "$name" =~ ^[A-Za-z][A-Za-z\ .\'-]*$ ]] || die "Use the teammate's first name, like Sam."
[[ "$url" =~ ^https://[^/]+/v1/hooks/[0-9a-f]{16}/wf-slack-bot\.slack/[^/]+$ ]] ||
  die "That is not the URL setup.sh prints (https://relay.t3.codes/v1/hooks/…/wf-slack-bot.slack/…)."

# Slack checks the URL when the app is created; this is the same check.
reply="$(curl -s --max-time 20 -X POST -H 'content-type: application/json' \
  --data '{"type":"url_verification","challenge":"t3-slack-bot-new"}' "$url" || true)"
[[ "$reply" == "t3-slack-bot-new" ]] ||
  die "Their URL did not answer Slack's check. Their T3 must be running and online; ask them to run setup.sh again."

handle="$(printf '%s' "${name%% *}" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9')-t3"

template="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)/manifest.yaml"
if [[ -f "$template" ]]; then
  manifest="$(cat "$template")"
else
  manifest="$(curl -fsSL "$RAW/manifest.yaml")" || die "Could not download the manifest template."
fi
manifest="$(printf '%s\n' "$manifest" | grep -v '^# ')"
manifest="${manifest//__NAME__/$name}"
manifest="${manifest//__HANDLE__/$handle}"
manifest="${manifest//__URL__/$url}"

printf '%s\n' "$manifest"
if command -v pbcopy >/dev/null; then
  printf '%s\n' "$manifest" | pbcopy
  copied=" (it's on the clipboard)"
fi
cat >&2 <<EOF

Next, for @$handle:
  1. https://api.slack.com/apps → Create New App → From a manifest → the workspace → paste the
     manifest above${copied:-} → Create. Slack checks the URL; it should pass.
  2. Install App → Install to Workspace → Allow.
  3. Send $name, ideally as a 1Password share:
     - Bot User OAuth Token (xoxb-…), on the Install App page
     - Signing Secret, under Basic Information → App Credentials
  4. Optional: add $name on the app's Collaborators page, so they can manage it too.
EOF
