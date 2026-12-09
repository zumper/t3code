# Your own Slack bot for T3 Code

Tag your bot in a Slack thread, for example `@sam-t3 investigate this`, and your T3 Code starts an
agent on it with the whole thread as context.

- The bot reacts 👀 on the message that tagged it.
- When you tag it, the agent starts right away. When someone else tags it, the message gets ⏳ and
  T3 asks you to **Start** or **Decline**, showing the whole thread.
- The agent's thread is titled `#channel · requester · topic`, where the requester is whoever
  started the Slack thread.
- When the agent finishes, the message gets ✅ (❌ if it failed, 🚫 if you declined). T3 then
  shows you its reply: **Post**, **Post my text** or **Skip**. Nothing reaches Slack without
  your OK.

Each person has their own bot, their own @name and their own T3. It needs a
[zumper/t3code](https://github.com/zumper/t3code/releases) build from 2026-12-09 or later.

## Set up your bot

1. In T3, turn on **Settings → Labs → Workflows** and **Settings → Hold webhooks while offline**.
   If T3 Connect isn't on yet, run `t3 connect`.
2. Run:

   ```sh
   bash <(curl -fsSL https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot/setup.sh)
   ```

   It asks which folder the agents work in (`~/src/zumper` by default) and adds it as a T3
   project if needed. Then it prints a URL.
3. Send that URL to the Slack admin. They send back a bot token and a signing secret.
4. Run the same command with `--secrets` at the end and paste both, plus your Slack member ID
   (your profile → **⋯** → **Copy member ID**).
5. In each channel where you want the bot, type `/invite @<your bot>`. Slack only tells the bot
   about mentions in channels it's in.

Your settings live in `~/.config/t3-slack-bot/config.json` (readable only by you). To have agents
use a cheaper model than the project's default, add
`"model": { "instanceId": "claudeAgent", "model": "claude-sonnet-5-5" }`.

To update the workflow, run step 2 again. Your settings are kept.

## For the Slack admin

With the teammate's first name and the URL they sent:

```sh
bash <(curl -fsSL https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot/new-bot.sh) Sam 'https://relay.t3.codes/v1/hooks/…'
```

It checks that their URL answers Slack's check, prints the app manifest for `@sam-t3` and copies
it to the clipboard. Then it lists the steps: create the app from the manifest, install it, and
send them the bot token and signing secret.

## Good to know

- Mentions that arrive while your machine is asleep wait up to 24 hours.
- If you cancel a run in T3, its ⏳ or 👀 stays on the Slack message.
- If an agent can't start, for example because its provider isn't ready, the message gets ❌.
  Tag the bot again to retry.
- Answer or cancel requests that are waiting on you before you update the workflow.
