# Current working checkpoint

## Current state (replace, do not append)

- MEMORY-001 documentation verification: [PR #261](https://github.com/janisp123/idle_game/pull/261) merged at `216b47335eff435c8eef349aa8410bc30ea819e7`; remote main readback verified. Existing task pointers and release gates unchanged.

- Repository: `janisp123/idle_game`; canonical `main:docs/TD_LIST.md`; base read `c28ec9531aa26d978d0ce02d2f76e8ebea6ec201`. Website source mapping: https://janisp123.github.io/idle_game/ and https://janisp123.github.io/idle_game/play/; current hosting bytes not independently rechecked in this docs migration.
- Verified source integration from PR metadata: STAFF-001 [#256](https://github.com/janisp123/idle_game/pull/256), merge `6cc593815c3b915993d095be36c238d1809f1b78`; Forge spacing [#257](https://github.com/janisp123/idle_game/pull/257), `db04236ffe3626332c9968215f29ed4224ac533d`; static account entry [#258](https://github.com/janisp123/idle_game/pull/258), `c28ec9531aa26d978d0ce02d2f76e8ebea6ec201`. REPO-CLEANUP-002 accepted; [final audit](mechanics/REPO_CLEANUP_002_FINAL_AUDIT.md). Do not repeat integrated slices.
- ACCOUNT-PERSISTENCE-001: #259 and #260 were closed unmerged on December 2 and are historical only. New branch `feature/account-cross-device-lab` starts from `7babf77e7ed2501339f36bb30a65c99094f10274` and reuses the established Django/allauth flow for a strictly disposable account and save slice. No live accounts or service deployment. Review current draft and exact checks before continuing.
- MEMORY-001: Owner-approved docs migration; chat; documentation integrated; fresh-agent recovery acceptance pending. Next: verify fresh-session recovery; resume product work only within approved scope. Existing functional, numerical balance, save, privacy, security and release gates unchanged.
- Evidence: [exact previous checkpoint](https://github.com/janisp123/idle_game/blob/c28ec9531aa26d978d0ce02d2f76e8ebea6ec201/docs/WORK_CHECKPOINT.md), [TD list](TD_LIST.md), [changelog](CHANGELOG.md), [decisions](DECISIONS.md), [mechanics map](mechanics/README.md). Historical evidence preserved; no new tests or live checks claimed.
