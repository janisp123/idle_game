# REPO-CLEANUP-002 final audit

The audit compared the original protected baseline `ea49cec28939ba0dcd75e6a2b6f150f6801b79cc` with a fresh GitHub checkout after Phase 08 at `61ac1550fe1f48f4630dfdb21841e1ca69b0e001`. This is the audited implementation revision. The final documentation PR records evidence and the acceptance checkpoint. [Final audit PR](https://github.com/janisp123/idle_game/pull/253)

## Results

| Measure | Original | Audited | Difference |
| --- | ---: | ---: | ---: |
| Remote branch heads | 240 | 23 | −217 |
| Tracked files | 410 | 416 | +6 |
| Tracked file bytes | 19,119,016 | 12,354,116 | −6,764,900 |
| Tracked files under `site/` | 108 | 97 | −11 |
| Tracked bytes under `site/` | 5,137,221 | 4,730,172 | −407,049 |
| Tracked mechanics JSON bytes | 10,659,473 | 4,102,897 | −6,556,576 |
| Public play import-map entries | 79 | 39 | −40 |
| Public play module URLs | 69 | 69 | 0 |

Branch counts use the original inventory and the remote readback immediately after Phase 08 merged, before the final audit branch was opened. Phase 01 explicitly deleted 216 refs with exact-SHA leases. The original inventory included a temporary cleanup branch, and the audited remote contains main and the 22 documented exceptions. The 194 archival tags are separate from the branch count. Tracked bytes sum Git tree files and exclude history size. [Branch manifest](REPO_CLEANUP_002_REF_MANIFEST.md)

## Verification

- **Recovery.** A fresh fetch recovered all 194 original archive targets and passed Git connectivity. The 22 other deleted branch tips remain reachable through main ancestry. The 22 deliberately retained branch tips match the manifest. All 62 original simulation files remain recoverable at their pinned revision. Forty-five checked-out originals are byte-identical, including all 22 executable inputs. The 17 compacted outputs preserve their original aggregates and metadata. [Evidence index](SIMULATION_EVIDENCE_INDEX.md)
- **Governance, documentation and library.** The current instructions and decision register separate live approvals from historical designs, retain all 105 previous decision IDs, and preserve the full release and save rules. The active backlog keeps unfinished work. The technical library retains its articles, citations, queue and negative evidence. Static protocol, library link and site checks passed from the fresh checkout. The report candidate resolves 605 local Markdown links and anchors.
- **Public behavior.** The graph from the play entry resolves all 69 module URLs to the same edges and byte-identical 63 modules as the original baseline. Both public HTML entry points are present. Current shared manager work and migration paths and raid rule 5 remain available. Historical UI modules and styles are test fixtures. The full release gate includes the current Play Now route, old UI fixtures, site, save, offline, combat and endgame tests. [Source map](README.md)
- **Pages and transfer.** Deployed revision `13577a78c91d8a037fbe72e10cab54cc9283b476` has the same site tree as the audited implementation. The live landing page, play page and optimized PNG matched byte-for-byte. Four retired asset URLs returned 404. Chromium tests at 390 px and 1440 px rendered identical landing screenshots, kept the stale tab usable, and reused cached modules on warm loads. The cold landing hero body was 168,541 bytes smaller, and cold play HTML and resource transfer was 3,380 bytes smaller in the local browser measurement. [Pages run](https://github.com/janisp123/idle_game/actions/runs/46196607212) · [Website measurements](REPO_CLEANUP_002_WEBSITE_VERIFICATION.md)
- **Test and release gates.** The audited implementation passed the full 28-job release gate and standalone protocol. Nine Node save and deterministic/offline scenarios, all five Chromium save scenarios and both Chromium smoke viewports passed from the fresh checkout. The final audit PR records its own protected release results and independent review. [Phase 08 full CI](https://github.com/janisp123/idle_game/actions/runs/46197537457) · [Infrastructure audit](REPO_CLEANUP_002_TEST_INFRASTRUCTURE.md)

## Integration ledger

| Phase | Merged revision | Record |
| --- | --- | --- |
| 01 Git hygiene | `da8d4c7` | [#245](https://github.com/janisp123/idle_game/pull/245) |
| 02 Agent instructions | `8053f78` | [#246](https://github.com/janisp123/idle_game/pull/246) |
| 03 Documentation | `5a8e11c` | [#247](https://github.com/janisp123/idle_game/pull/247) |
| 04 Knowledge library | `5866d84` | [#248](https://github.com/janisp123/idle_game/pull/248) |
| 05 Simulation evidence | `05c77f5` | [#249](https://github.com/janisp123/idle_game/pull/249) |
| 06 Source isolation | `a2d16f2` | [#250](https://github.com/janisp123/idle_game/pull/250) |
| 07 Website | `13577a7` | [#251](https://github.com/janisp123/idle_game/pull/251) |
| 08 Test infrastructure | `61ac155` | [#252](https://github.com/janisp123/idle_game/pull/252) |

## Retained exceptions and acceptance

The branch manifest identifies the 22 retained exact heads and why each remains available. Shared engine paths and active or historical fixture media retain test or runtime dependencies. The byte-identical live and retired art pair has separate verified contracts. The infrastructure record preserves the failed Chromium startup attempt and the reproduced quota-test timing failure, with their passing follow-up checks. Existing gameplay, balance and feature follow-ups remain in the active backlog. The Owner accepted the completed audit on 2026-11-29, ending the feature freeze. [Closeout record](../CHANGELOG.md#2026-11-29--repo-cleanup-002-done)

## Landing page follow-up

After the audit merged, the Owner approved matching the About section to the Archives color and insetting the Archives row numbers and arrows. The audit tables still describe their original measured revision. [PR #254](https://github.com/janisp123/idle_game/pull/254) merged at `c3a67d3e` and passed all 28 release jobs and standalone protocol. [Pages run](https://github.com/janisp123/idle_game/actions/runs/46230701852) published the revision, and [live verification](https://github.com/janisp123/idle_game/pull/254#issuecomment-7251538659) confirmed both fixes at four viewport widths before Owner acceptance.
