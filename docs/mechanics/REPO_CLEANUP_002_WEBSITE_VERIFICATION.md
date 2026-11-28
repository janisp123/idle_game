# Website cleanup verification

The comparison uses deployed Phase 06 revision `a2d16f25d0d1a1af5228ecffaa1faeda3ef30e59` and the candidate in [PR #251](https://github.com/janisp123/idle_game/pull/251).

| Measurement | Before | Candidate | Change |
| --- | ---: | ---: | ---: |
| Tracked files under `site/`, bytes | 5,031,648 | 4,730,172 | −301,476 |
| Landing hero PNG body, bytes | 2,665,574 | 2,497,033 | −168,541 |
| Cold landing hero transfer, bytes | 2,665,874 | 2,497,333 | −168,541 |
| Cold play navigation and resources, bytes | 554,159 | 550,779 | −3,380 |
| Cold play module transfer, bytes | 508,942 | 508,942 | 0 |
| Import-map entries | 79 | 39 | −40 |
| Resolved module URLs on the public play route | 69 | 69 | 0 |

The tracked figures sum file bytes under `site/`. Transfer figures are Chromium Resource Timing values from the same localhost HTTP server. They include browser-reported overhead and apply to this test setup. The original RGB PNG has 1,573,352 pixels at 1672 × 941. Its optimized PNG decoded to the same SHA-256 `2b21e548539dd397cea586476de8560516f4165218e4f49f8fecdea3aaa0385c`. The URL, Open Graph reference and dimensions are intact. [Original image](https://github.com/janisp123/idle_game/blob/a2d16f25d0d1a1af5228ecffaa1faeda3ef30e59/site/assets/gladiator-shield-clash.png)

At 390 px and 1440 px, Chromium rendered pixel-identical landing viewport screenshots with reduced motion. Play Now opened the manager with seven visible fighter positions. Before and after, the browser fetched exactly the same 69 module URLs. A warm candidate reload and a new candidate tab reusing the baseline browser cache each reported zero module transfer bytes. The already-open baseline tab remained usable across the server switch and accepted a Balanced stance click. Both runs completed without request failures or uncaught page errors.

The source graph check followed literal imports from both published HTML entries with the original import map. Each removed alias was absent from that traversal. The retained aliases resolve each original live edge to the identical URL. No nonliteral imports were found in the public entry graph. The three legacy stylesheets are byte-identical fixtures, and localhost serves their original URLs for historical smoke coverage. The obsolete gate image had no live, test or documentation reference. Its Git blob `0f493636928b8f24d52809b350d26deef5024e3e` remains recoverable from protected main history. [Archived gate artwork](https://github.com/janisp123/idle_game/blob/a2d16f25d0d1a1af5228ecffaa1faeda3ef30e59/site/assets/long-absent-gate.webp)
