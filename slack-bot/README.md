# Your own Slack bot for T3 Code

Tag your bot in a Slack thread, for example `@sam-t3 investigate this`, and a new thread starts in
your T3 with the whole Slack thread as context. Everything else happens in that thread.

- The bot reacts 👀 on the message that tagged it. The thread is titled
  `#channel · requester · topic`, where the requester is whoever started the Slack thread.
- When you tag it, the agent starts right away. When someone else does, the message gets ⏳ and
  the agent first asks you **Start** or **Decline** in the thread.
- The agent posts in Slack only to ask a question it's stuck on, or to say the work is live
  (deployed and usable). It shows each post first and asks **Post**, **Edit** or **Skip**.
  Everything else it reports to you in T3 only. When it's done, the message gets ✅ (🚫 if you
  declined, ❌ if the agent couldn't do it); a question leaves 👀 until then.
- Tagging the bot again in the same Slack thread sends the new messages to the same T3 thread,
  as its next turn. A new T3 thread starts only if that one was archived or deleted.
- The agent can only post through the bot after you say so in the thread. That's an instruction
  it follows, not a lock, so read what it asks before you answer.

Each person has their own bot, their own @name and their own T3. It needs a
[zumper/t3code](https://github.com/zumper/t3code/releases) build, 0.1.16-nightly.20261209.9002 or later.

## Set up your bot

1. In T3, turn on **Settings → Labs → Workflows** and **Settings → Hold webhooks while offline**.
   If T3 Connect isn't on yet, run `t3 connect`.
2. Run:

   ```sh
   bash <(curl -fsSL https://raw.githubusercontent.com/zumper/t3code/fork-ci/slack-bot/setup.sh)
   ```

   It asks:
   - which folder the agents work in (`~/src/zumper` by default; it's added as a T3 project if
     needed)
   - your first name, and the @name people will tag your bot with (`sam-t3` by default)
   - your Slack member ID (in Slack: your profile picture → **Profile** → **⋯** → **Copy member
     ID**)

   Then it puts a message on your clipboard.
3. Send that message to the Slack admin. You're done. When the admin has made your bot, it DMs
   you.
4. In each channel where you want the bot, type `/invite @<your bot>`. Slack only tells the bot
   about mentions in channels it's in.
5. Make sure the agents' project has a default model in T3. The bot starts each thread with the
   project's default model; if it has none, every mention gets ❌ and the thread can't start
   (`Pass modelSelection: the project has no default model`). Or set `"model"` in the config
   below.

Your settings live in `~/.config/t3-slack-bot/config.json` (readable only by you). To have agents
use another model than the project's default, for example a cheaper one, add
`"model": { "instanceId": "claudeAgent", "model": "claude-sonnet-5-5" }`.

To update the workflow, run step 2 again. Your settings are kept. To start over with a new bot,
run it with `--new-bot` at the end.

## For the Slack admin

Paste the command from the teammate's message into a terminal. It:

1. Checks that their T3 answers, then prints the app manifest (JSON) for their bot and copies it to your
   clipboard.
2. Waits while you create the app from the manifest (https://api.slack.com/apps → **Create New
   App** → **From a manifest**) and install it.
3. Asks for the bot token and signing secret, checks the token with Slack, and sends both
   straight to the teammate's T3.

The secrets never pass through anyone's messages. `setup.sh` made a one-time key on the
teammate's machine and put its public half in the message. Your script encrypts the secrets with
it, and the teammate's T3 decrypts them, saves them, and deletes the key. If their T3 is offline,
the script says so; run the same command again later.

## Good to know

- Mentions that arrive while your machine is asleep wait up to 24 hours.
- If you stop or archive a thread before the agent finishes, its ⏳ or 👀 stays on the Slack
  message.
- If the thread can't start, for example because T3 can't find the project or the project has no
  default model (step 5), the message gets ❌. Tag the bot again to retry.
- You can keep talking to the agent in the thread after it posts, like any other thread.
