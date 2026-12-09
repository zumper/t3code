# T3 Code daily

Upstream [T3 Code](https://github.com/pingdotgg/t3code) nightlies with a few local patches.

## What's different from upstream

The patches live on the `daily` branch. List them with
`git log --oneline upstream/main..daily`.

### Drill-down snooze menu

The snooze menu on a sidebar row, and **Snooze** in a thread's menu, gain two submenus below
your presets:

- **In → Hours → 1 to 24 hours**, or **In → Days → 1 to 14 days**
- **Next week → Monday to Friday → any hour**, for example *Next week → Wednesday, Nov 18 → 2:00 PM*

A next-week choice remembers the exact time the menu showed, so picking it just after midnight
still snoozes to the day you saw. **Custom…** stays at the bottom.

![Snooze menu open at Next week → Wednesday, Nov 18, listing every hour of the day](docs/snooze-menu.png)

### Import cookies from a browser tab's menu (desktop)

Upstream imports cookies only when you create a new browser profile, and you must quit the
source browser first. Here, any browser tab can import into the profile it already uses:

**⋯ → Import cookies from → Chrome · Default**: the cookies are copied into the tab's profile
and the page reloads, already signed in.

- Chrome-based browsers and Safari can stay open on macOS and Linux. The import reads a copy of
  their cookie database, not the live file. Firefox, Zen and every browser on Windows still have to
  be closed.
- It also works for tabs the server runs. The desktop app decrypts the source browser's cookies,
  then the server loads them into that tab's browser through a new `preview.importCookies` call.
- The **Add profile** flow in **Settings → Browser** uses the same no-quit import.

### Pinned skills beside the composer

Skills you use often can sit as buttons next to the composer's attach button. One click sends the
skill. Any text already in the composer goes with it, as `$skill your text`.

![The composer with babysit and wrap-up pinned as buttons next to the attach button, and the pin button after them](docs/pinned-skills.png)

- **Pin or unpin:** the pin button beside them opens a searchable list of the skills the
  thread's provider offers. Check a skill to pin it, uncheck to unpin. **Settings → Chat →
  Pinned skills** holds the same list as comma-separated names.
- **Tooltips:** hovering a button shows the skill's description and its `argument-hint`, for
  example `$ticket <ticket-id> [additional context]`.
- **Required arguments:** when the hint has a `<required>` part and the composer is empty, a
  click puts `$skill ` in the composer for you to finish instead of sending it. Skills with
  only `[optional]` or no arguments send right away.
- A button shows only when the thread's provider has that skill. Pins for other providers' skills
  are kept. Hints come from Claude only, so Codex skills show a description but never count
  as needing an argument.

### A watched pull request stays in Working while a review is requested

Upstream, a thread watching a pull request (`watch_pull_request`, or asking the agent to babysit
it) stays in **Working** only while the PR's checks run. Once they finish, it drops to your inbox,
even when the agent is just waiting for a reviewer it asked for.

Here, on GitHub, the thread also stays in **Working** while any requested review is outstanding:
until every requested reviewer has reviewed, or the request is removed. The watch still wakes the
agent on that review, as before.

Every approval from a person still reaches your inbox. Ask two people and get one approval: the
thread comes back to you with it. From that approval on, the remaining requests stop holding the
thread, so later reviews land in your inbox too, until the agent watches the PR again (babysit does
on every request), which holds afresh. A bot's approval, such as roomie-review's, doesn't count. To bring
the thread back sooner, the agent calls `unwatch_pull_request` (or you click the eye in the thread
details card).

Other hosts behave as upstream. A host opts in with the `pendingReviewers` capability, which says
its detail read lists only reviews still owed.

### Reviewers on the thread details pull request card

Upstream, the pull request card in the thread details panel shows checks and the merge action but
nothing about reviews, so an approval stays invisible until you open the pull request.

Here, an open pull request's card also shows its reviewers after the checks, with a button to ask
for another review:

![The thread details card for #11138: checks passed, roomie-review's avatar ringed green for approved, the request-a-review button, and Merge](docs/thread-details-reviewers.png)

- **Avatars:** each reviewer's ring shows their latest verdict: approved, changes requested,
  commented, or out of date once commits land after it. Hover for their name and verdict.
  Someone who reviewed still shows after GitHub drops them from the request list, so a bot's
  approval appears too.
- **Request a review:** the person-plus button opens the same searchable picker as the
  pull request's Summary tab. It's greyed out without write access, and hidden on hosts that
  can't list people (Azure DevOps).
- Merged and closed pull requests look as upstream. The card reads the pull request's activity
  to find verdicts; opening the pull request afterwards reuses it.

### Agents can drive your own Chrome, Firefox or Safari

This build carries the upstream pull request
[pingdotgg/t3code#51701](https://github.com/pingdotgg/t3code/pull/51701), which is not merged
upstream yet. A browser extension lets an agent work in your real browser, with your sign-ins,
password manager and extensions, instead of the signed-out browser T3 runs for it. The agent works
only in its own tabs or in tabs you hand it. You can watch it work, take over, and hand back.

To set it up:

1. **Settings → Browser → Agent access → Install extension**, then pick your browser. When T3 runs
   on this computer (the Mac app, or `localhost`), this installs straight into `~/.t3/`. For a
   server you reach over the network, such as a `t3` host, it shows a `curl … | sh` command
   instead. Run that on the computer your browser runs on.
   - **Chrome, Arc, Dia, Brave, Edge:** in `chrome://extensions`, turn on **Developer mode**,
     click **Load unpacked**, and pick `~/.t3/browser-extension`.
   - **Firefox, Zen:** in `about:debugging#/runtime/this-firefox`, choose **Load Temporary
     Add-on…** and pick `~/.t3/browser-extension-firefox/manifest.json`. Firefox drops temporary
     add-ons when it quits, so load it again after a restart.
   - **Safari:** needs Xcode. The install builds and opens `T3 Code for Safari.app`. Then in
     Safari, turn on **Develop → Allow Unsigned Extensions** and enable **T3 Code for Safari**
     under **Settings → Extensions**.
2. Pair the extension with your T3. Either open T3 Code in that browser and click **Connect**
   in the T3 toolbar menu, or use **Copy pairing link** in **Settings → Browser** and paste it
   under **Pair link** in the extension. **Sign in with T3 Connect** does not work yet: it needs
   a relay change that `relay.t3.codes` hasn't deployed.
3. Turn on **Prefer external browser** in the same settings section, or tell the agent to use
   your browser.

The full guide is
[docs/user/external-browser.md](https://github.com/zumper/t3code/blob/daily/docs/user/external-browser.md)
on `daily`. One extra fork patch puts the extension into the Linux `t3` archive. The pull request
leaves it out, so without that patch, installs from a `t3` host say the extension is "not built
yet". The release smoke test downloads the extension from the packaged server to keep it working.

### T3 Connect works when `--host` names a specific address

Binding the server to one address, such as a Tailscale IP:

```sh
t3 serve --host 100.64.0.10
```

made the server register that address as its origin with the T3 Connect relay. The relay accepts
only loopback origins, so it answered 401, which the server misread as "link revoked" (starting with upstream
0.1.10-nightly.20261112). This build registers `127.0.0.1` (or `[::1]`) instead; put a
loopback forwarder in front of the server if nothing listens there. A host already marked
revoked recovers on its own once it starts this build; don't re-link it.

### Webhook triggers can answer a URL check

`webhook("name", { reply })` in a workflow answers a request with the string `reply` returns,
and HTTP 200, without starting a run. Services such as Slack check a new webhook URL this
way before they send it anything. [slack-bot/](slack-bot/) uses it to give each teammate their
own Slack bot that starts agents in their T3.

### The launch check can run beside an open app

`T3CODE_DESKTOP_APP_DATA_DIR` moves the desktop app's Electron profile, and with it the
single-instance lock, to another folder. `scripts/smoke-desktop-app.ts` sets it, so the release
build's launch check works on a Mac where T3 Code (Nightly) is already open.

### macOS builds without an Apple team

When `T3CODE_APPLE_TEAM_ID` is unset, `scripts/build-desktop-artifact.ts` signs the app with
whichever certificate electron-builder finds, and uses the runtime entitlements without the
passkey ones (those need T3's Apple team and its provisioning profile). That is how this
repository signs its releases with Zumper's Developer ID certificate. As a result, passkey sign-in
in the built-in browser is not available in this build.

## How releases are built

- `daily`: the patches, on top of an upstream nightly tag or upstream `main`.
- `fork-ci` (default branch): `.github/workflows/daily-release.yml`. Every 4 hours it takes the
  newest upstream nightly tag, cherry-picks `daily` onto it, builds the macOS arm64 app, the
  Linux x64 app (AppImage and .deb) and the Linux x64 `t3` archive, and publishes them here as a
  release with the same version. If the
  patches stop applying, the run fails and nothing is published.
- The macOS job runs on the owner's Mac, a self-hosted runner labelled `t3-daily-mac`, because
  GitHub's hosted macOS runners are often unavailable for hours. While that Mac is asleep or off,
  the job waits for it. To build one run on GitHub's runners instead, start it by hand with
  `-f mac_runner=github`.

The macOS app is signed with a dedicated **Developer ID Application: Zumper, Inc. (ZF2J5GWCT9)**
certificate (secrets `CSC_LINK`, `CSC_KEY_PASSWORD`; the `.p12` carries Apple's Developer ID G2
intermediate). The in-app updater only installs builds from the same Apple team, and the macOS
keychain trusts the team across updates, so keep signing with team ZF2J5GWCT9. When the
certificate expires (Jan 2028), ask Zumper's Apple account holder for a new Developer ID
Application certificate on the same team. Builds before 2026-12-04 were self-signed, so the
updater can't move them to the Developer ID builds; reinstall those once from the `.dmg`.

## Machines

**macOS desktop:** quit T3 Code, install the `.dmg` from the newest release over
`/Applications/T3 Code (Nightly).app`, then run
`xattr -dr com.apple.quarantine "/Applications/T3 Code (Nightly).app"` (the app is signed but not
yet notarized).
After that, Settings → About updates from this repository.

**Linux desktop (x64):** quit T3 Code and install the newest release's `.deb`
(`sudo apt install ./T3-Code-*-amd64.deb`) or AppImage in place of the official one. Linux builds
are unsigned, upstream's included, so nothing else changes; the in-app updater then follows this
repository.

**`t3` hosts (Linux x64):** point the service and your shell at this repository's archives:

```sh
mkdir -p ~/.config/systemd/user/t3code.service.d
printf '[Service]\nEnvironment=T3CODE_RELEASE_BASE_URL=https://github.com/zumper/t3code/releases/download\n' \
  > ~/.config/systemd/user/t3code.service.d/daily.conf
systemctl --user daemon-reload
echo 'export T3CODE_RELEASE_BASE_URL=https://github.com/zumper/t3code/releases/download' >> ~/.profile
T3CODE_RELEASE_BASE_URL=https://github.com/zumper/t3code/releases/download \
  t3 update <newest release version, e.g. 0.1.8-nightly.20261107.4340> --yes
```

`t3 update` without a version picks the newest upstream nightly, which fails until this
repository has published it.

## The self-hosted Mac runner

It lives in `~/actions-runner-t3code` and runs as a launchd agent in the owner's login session
(it needs one to open the app's window for the launch check). It's registered to this repository
only, with no default labels, so only jobs that ask for `t3-daily-mac` run on it. Outside
contributors' pull request workflows need approval before they run at all (**Settings → Actions →
Approval for running fork pull request workflows → Require approval for all external
contributors**), since a public repository's pull requests could otherwise run code on the Mac.

On the Mac, the job uses the owner's own `vp` and Homebrew `cargo` instead of installing toolchains
into their home. Set it up once:

```sh
cd ~/actions-runner-t3code
./config.sh --url https://github.com/zumper/t3code --token <registration token> \
  --name "$(scutil --get LocalHostName)-t3-daily" --labels t3-daily-mac --no-default-labels --work _work
./svc.sh install && ./svc.sh start     # ./svc.sh stop / uninstall to remove it
```

Get the registration token with
`gh api -X POST repos/zumper/t3code/actions/runners/registration-token -q .token`. The service
keeps the `PATH` it was installed with, so reinstall it (`./svc.sh uninstall && ./svc.sh install`)
after moving `vp` or `cargo`.

## Changing the patches

```sh
git fetch upstream --tags
git switch daily && git rebase --onto <new nightly tag> <old base tag> daily
git push --force-with-lease fork daily
gh workflow run daily-release.yml -R zumper/t3code
```

To ship a patch before the next upstream nightly, build an upstream commit instead of a tag:

```sh
gh workflow run daily-release.yml -R zumper/t3code \
  -f ref=<upstream commit SHA> -f version=0.1.10-nightly.<today YYYYMMDD>.<N>
```

Use `N` from `9001` up, one above the last manual build that day. Upstream's numbers stay below
that, so a manual build never takes a version an upstream nightly will need. The catch: it outranks
every later nightly from the same day, so the app skips those and updates again with the next
day's first nightly.
