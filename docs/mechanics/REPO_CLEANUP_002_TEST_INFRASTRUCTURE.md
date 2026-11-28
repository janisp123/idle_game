# Test infrastructure audit

Phase 08 starts at `13577a78c91d8a037fbe72e10cab54cc9283b476`, the verified website release. The implementation adds eight root-scoped ignores for local smoke and stabilization output. The producers still write to the same paths, and Actions can upload those files independently of Git tracking. Fixture paths under `tools/fixtures/` and original evidence under `docs/mechanics/` remain eligible for normal tracking.

| Area | Finding | Disposition |
| --- | --- | --- |
| Release gate | The full path checks protocol, browser/site, combat, endgame, systems lab, baseline, save integrity, and team audit and sensitivity. The standalone protocol is a distinct required check. | Keep the required checks, fail-closed policy and full functional path. |
| Deployment | Pages validates the actual merged tree before publishing. Its validation overlaps PR checks because publication verifies the merge revision. | Retain the post-merge check and separate deployment verification. |
| Action sources and permissions | All 42 external action references in 11 workflow files use 40-character commit pins. The PR gate uses read-only access, and Pages retains its existing deploy and notification permissions. | Keep the workflow files, pins and permissions byte-for-byte. |
| Current and historical fixtures | Legacy UI modules and styles are served by the localhost fixture harness. Current browser, save, migration and deterministic combat tests use the actual resolver. | Keep both fixture paths and all assertions. |
| Identical artwork | The live `fighting.webp` and archived `bandit_raiding.webp` share one blob. The live asset and exact retired-art fixture have separate reference and audit contracts. | Retain both paths and the retired-art hash check. |
| Chromium startup failure | In Phase 03, the browser job timed out before acquiring `DevToolsActivePort` while all nine Node save checks passed. The unchanged local browser harness passed five cases. The exact-head CI retry passed 28/28. | Preserve the failed attempt; future startup failures still block the gate. [Failure and retry record](https://github.com/janisp123/idle_game/pull/247#issuecomment-7243272328) |

The generated files and directories in this change were absent from Git tracking at the baseline. `git check-ignore` verified all eight root paths and confirmed that same-named paths in fixture and evidence directories are outside these rules. The workflow, test and public trees are unchanged in this phase.
