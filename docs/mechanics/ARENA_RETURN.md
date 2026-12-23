# Long offline Arena returns

VIGIL-PLAYABLE-2500 · 23 December 2026 · [#376](https://github.com/janisp123/idle_game/pull/376) · Base e47786b2

On signed-in startup, wait for the account save and validate the session. For at least one full repeating schedule with three or more recruited fighters, prepare the even and odd indexes in two temporary browser workers. The existing resolver uses the same seed, frozen kit, arena, positions, equipment, and outcome rules. Only the combat session goes to the workers. They do not read storage, award rewards or upload data.

The game checks both worker build IDs, indexes, counts and summary fields. It uses the results only for the same session object during the original, synchronous settlement. The ordinary code still handles partial bouts, practice, progression, coin remainders, the storage conflict check, validation, visibility and upload. No save format change. Short returns, guest play, active raid buffs, Tower and raid attempts keep the original path. If workers fail, disagree on version or exceed twelve seconds, both terminate and the game calculates normally. Revert app and static files together to #375 if necessary.

## Reproduction

Run `node tools/play-build/build.mjs --check` with the locked build dependencies. Run `node --test tools/test_arena_return.mjs` to compare all 256 summaries, a partial cursor, the complete result and failure cases. In the disposable Django account lab run `python -m django test tools.vigil_loading_budget --noinput`. The two diagnostic files are unchanged from [#367](https://github.com/janisp123/idle_game/pull/367) at 8cccd122. Only synthetic saves are used.

Seed 20261128, seven fighters, grade 7, one day away, older kit, 2,628 coins, cursor 8,640. Chromium emulates a cold Pixel 7 with 4× CPU slowdown, 5 Mbps and 80 ms latency. It checks the signed save, full progress fields and a real fighter tap. Each of three starts must reach usable controls in at most 5,000 ms on the reference runner. Browser throttling need not apply equally to worker threads. This is a lab target, not a physical phone guarantee.

## Local observations

The previous hosted baseline was 9,583, 9,584 and 9,570 ms. A profile of this revision's original code recorded 302,468 actions for the 256 bouts. Single local Chromium 149 smoke measurements were 36,882 ms serial, 7,105 ms with two workers in the frame and 7,257 ms with validation. Launching from the parent instead gave 6,574 ms with two workers and 8,066 ms with three. All missed five seconds on this machine. The frame keeps save validation ahead of computation. No parent handoff or third worker is part of the candidate. A trial with fixed actor fields alone took 5,677 ms in Node versus 7,102 ms serial and was discarded. Timings are machine dependent. See the PR for hosted qualification.
