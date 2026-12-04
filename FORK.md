# StealthyGazer fork

Based on ryanbr/TwitchAdSolutions. Original history, authorship, and MIT license are preserved.

Stable vaft 68.5.136.1 / internal version 223 (upstream 68.5.136 / 222) adds:

- JSON serialization of the blob URL embedded in executable worker code.
- An allowlist for the player-type setting.
- A destination restriction on the worker request bridge.

Upstream adopted our worker-value serialization, playlist rejection propagation, and GraphQL origin check.

Both stable vaft formats carry the fixes. Testing variants, video-swap-new, and strip remain upstream versions.
These changes do not constitute a complete security audit. Live blocking in Firefox remains untested.

## Firefox with uBlock Origin

In My filters, add `twitch.tv##+js(twitch-videoad)` and apply changes.
Enable advanced-user settings and add this URL to `userResourcesLocation`:

```text
https://raw.githubusercontent.com/StealthyGazer/TwitchAdSolutions/master/vaft/vaft-ublock-origin.js
```

Preserve unrelated URLs by separating entries with spaces, but replace any existing Twitch script URL.
Restart Firefox. Do not combine Twitch-specific blockers. The branch URL can change; for a pinned version,
replace `master` with the full commit hash of a reviewed version.

Alternatively, the [stable userscript](https://github.com/StealthyGazer/TwitchAdSolutions/raw/master/vaft/vaft.user.js)
uses this fork for its update and download URLs. Choose one installation method.

To undo, remove our filter and resource URL, preserving unrelated resources, then reload Twitch.

## Checks and updates

```sh
node tests/test.js
node --test tests/hardening.test.cjs
```

Run the hardening suite with TEST_USERSCRIPT=1 as well to check the userscript.
In PowerShell: `$env:TEST_USERSCRIPT='1'; node --test tests/hardening.test.cjs`.
Review upstream changes individually and keep both stable formats patched.
Before claiming a working release, test pre-rolls, mid-rolls, channel changes, quality changes,
mute/pause, and post-ad recovery in Firefox.
