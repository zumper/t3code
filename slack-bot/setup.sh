#!/usr/bin/env bash
# Sets up your own Slack bot for T3 Code. Needs a zumper/t3code build 0.1.16-nightly.20261209.9002 or later.
#
#   setup.sh [folder]            Install the workflow for agents that work in <folder>, ask what
#                                to call your bot, and copy a message for the Slack admin. Once
#                                the bot exists, running it again only updates the workflow.
#   setup.sh --new-bot [folder]  Start over with a new bot.
# jq filters name $ENV values on purpose, so they stay single-quoted.
# shellcheck disable=SC2016
set -euo pipefail

RAW="https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot"
T3_HOME="${T3CODE_HOME:-$HOME/.t3}"
SECRETS="$T3_HOME/userdata/secrets"
WORKFLOW="$T3_HOME/workflows/slack-bot.ts"
CONFIG_DIR="$HOME/.config/t3-slack-bot"
CONFIG="$CONFIG_DIR/config.json"
SETUP_KEY="$CONFIG_DIR/setup-key.pem"

say() { printf '%s\n' "$*"; }
die() {
  printf 'setup: %s\n' "$*" >&2
  exit 1
}
for tool in t3 jq curl openssl; do
  command -v "$tool" >/dev/null || die "$tool is not installed."
done

# Writes the config through jq, so values are escaped and never pass through argv.
write_config() {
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

ask() { # ask <prompt> <default> -> the answer, or the default when empty
  local answer
  read -rp "$1${2:+ [$2]}: " answer
  printf '%s' "${answer:-$2}"
}

new_bot=false
if [[ "${1:-}" == "--new-bot" ]]; then
  new_bot=true
  shift
fi
case "${1:-}" in -h | --help)
  say "Usage: setup.sh [--new-bot] [folder]  (see the README next to it)"
  exit 0
  ;;
esac

folder="${1:-}"
if [[ -z "$folder" && -f "$CONFIG" ]]; then folder="$(jq -r '.project // ""' "$CONFIG")"; fi
if [[ -z "$folder" ]]; then
  default=""
  [[ -d "$HOME/src/zumper" ]] && default="$HOME/src/zumper"
  folder="$(ask "Folder the bot's agents work in" "$default")"
fi
folder="${folder/#\~/$HOME}"
[[ -d "$folder" ]] || die "$folder is not a folder."
folder="$(cd "$folder" && pwd)"

relay="$(cat "$SECRETS/cloud-relay-url.bin" 2>/dev/null || true)"
tunnel="$(jq -r '.tunnelName // ""' "$SECRETS/cloud-endpoint-runtime-config.bin" 2>/dev/null || true)"
key="${tunnel##*-}"
if [[ -z "$relay" || ! "$key" =~ ^[0-9a-f]{16}$ ]]; then
  die "T3 Connect is not set up on this machine. Run \`t3 connect\`, then run this again."
fi

# Copies a file that sits beside this script, or downloads it when the script was piped in.
fetch_file() {
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)"
  if [[ -f "$here/$1" ]]; then
    cp "$here/$1" "$2"
  else
    curl -fsSL "$RAW/$1" -o "$2" || die "Could not download $1."
  fi
}

tmp="$(mktemp "${TMPDIR:-/tmp}/slack-bot.XXXXXX")"
fetch_file slack-bot.ts "$tmp"
# T3 refuses a new version while runs of the old one are open, and keeps serving the old one, so
# update only once none are.
version="$(sed -nE 's/^ +version: ([0-9]+),$/\1/p' "$tmp" | head -1)"
if [[ -f "$WORKFLOW" ]]; then
  runs="$(t3 workflow list --json --limit 500 2>&1)" || die "T3 could not list workflow runs: $runs"
  open="$(jq --argjson v "${version:-0}" '[.[] | select(.workflow == "slack-bot" and .version != $v
    and (.status == "running" or .status == "waiting" or .status == "paused"))] | length' \
    <<<"$runs")"
  if [[ "$open" != 0 ]]; then
    rm -f "$tmp"
    die "$open Slack request(s) from the older workflow are still open. In T3, open the command palette → Open workflows, answer or cancel them, then run this again."
  fi
fi
mkdir -p "$(dirname "$WORKFLOW")"
mv "$tmp" "$WORKFLOW"
chmod 644 "$WORKFLOW"
say "Installed the workflow at $WORKFLOW"

mkdir -p "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR"
# The agent answers in Slack through t3-slack, which reads the token from the config beside it.
fetch_file t3-slack "$CONFIG_DIR/t3-slack.new"
chmod 700 "$CONFIG_DIR/t3-slack.new"
mv "$CONFIG_DIR/t3-slack.new" "$CONFIG_DIR/t3-slack"
# The workflow starts threads with t3, and T3's own PATH may not include it.
FOLDER="$folder" T3BIN="$(command -v t3)" write_config '.project = $ENV.FOLDER | .t3 = $ENV.T3BIN
  | .botToken = (.botToken // "") | .signingSecret = (.signingSecret // "")
  | .ownerUserId = (.ownerUserId // "")'
say "Agents will work in $folder"

if added="$(t3 project add "$folder" 2>&1)"; then
  say "$added"
elif [[ "$added" != *"lready"* ]]; then
  die "Could not add $folder as a T3 project: $added"
fi

path=""
for _ in $(seq 1 20); do
  hooks="$(t3 workflow hooks --json 2>&1)" || die "T3 could not list workflow hooks: $hooks"
  path="$(jq -r '.[] | select(.workflow == "slack-bot" and .name == "slack") | .path' \
    <<<"$hooks" 2>/dev/null || true)"
  [[ -n "$path" ]] && break
  sleep 1
done
if [[ "$path" != /api/hooks/* ]]; then
  die "T3 did not load the workflow. Check that T3 is running, that Settings → Labs → Workflows is on, and that T3 is the zumper/t3code build 0.1.16-nightly.20261209.9002 or later. T3 shows the workflow's own errors on its page under Workflows."
fi
url="$relay/v1/hooks/$key/${path#/api/hooks/}"
answers_challenge "$url" ||
  die "Slack could not reach your T3. It needs the zumper/t3code build 0.1.16-nightly.20261209.9002 or later, and T3 Connect must be online."

if [[ "$(cat "$SECRETS/cloud-hold-webhooks-while-offline.bin" 2>/dev/null)" != "true" ]]; then
  say ""
  say "Turn on Settings → Hold webhooks while offline, so mentions wait while this machine sleeps."
fi

if [[ "$new_bot" == false && -n "$(jq -r '.botToken // ""' "$CONFIG")" ]]; then
  say ""
  say "Your bot is already set up; the workflow is now up to date."
  exit 0
fi

say ""
full_name="$(git config --global user.name 2>/dev/null || true)"
[[ -n "$full_name" ]] || full_name="$(id -F 2>/dev/null || true)"
first="$(ask "Your first name" "${full_name%% *}")"
[[ "$first" =~ ^[A-Za-z][A-Za-z.\'-]{0,23}$ ]] || die "Use just your first name, like Sam."
handle="$(ask "What people type after @ to tag your bot" \
  "$(printf '%s' "$first" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9')-t3")"
handle="${handle#@}"
# Slack allows 80 characters here; it lowercases them for the bot's username.
[[ "$handle" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$ ]] ||
  die "Use letters, digits, ., - or _ (no spaces), like sam-t3 or C-T3O."
say "Your Slack member ID: in Slack, click your profile picture → Profile → ⋯ → Copy member ID."
member="$(ask "Paste it here" "$(jq -r '.ownerUserId // ""' "$CONFIG")")"
[[ "$member" =~ ^[UW][A-Z0-9]+$ ]] || die "A member ID looks like U012AB3CD."

# A new one-time key each time: the admin's script encrypts the bot's secrets to it, and the
# workflow deletes it once it has saved them.
rm -f "$SETUP_KEY"
(umask 077 && openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$SETUP_KEY" 2>/dev/null) ||
  die "Could not make a key with openssl."
MEMBER="$member" write_config '.ownerUserId = $ENV.MEMBER | .botToken = "" | .signingSecret = ""'

request="$(jq -nr --arg name "$first" --arg handle "$handle" --arg owner "$member" --arg url "$url" \
  --arg key "$(openssl pkey -in "$SETUP_KEY" -pubout)" \
  '{v: 1, name: $name, handle: $handle, owner: $owner, url: $url, key: $key} | tojson | @base64')"
message="Hi! Could you make my T3 Slack bot, @$handle? Paste this in a terminal:

\`\`\`
bash <(curl -fsSL $RAW/new-bot.sh) '$request'
\`\`\`"

say ""
say "Send this to your Slack admin:"
say ""
say "$message"
if command -v pbcopy >/dev/null; then
  printf '%s\n' "$message" | pbcopy
  say ""
  say "(It's on your clipboard.)"
fi
say ""
say "That's all. When the admin has made it, @$handle DMs you in Slack."
