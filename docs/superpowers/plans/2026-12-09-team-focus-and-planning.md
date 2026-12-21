# Team Focus and Planning Implementation Plan

**Goal:** Coordinated target selection for both sides, plus a real five seconds before each new fight with a visible Planning tactics bar. Feature correctness first, polish second, long-term XP calibration in beta.

**Architecture:** Keep deterministic target policy in a pure module. Use a new frozen encounter rules marker so old fights keep exactly their old outcomes. Preserve the existing resolver, awards, XP tables, and reward-per-fight values. New Arena cycle is 5s planning plus the existing 10s; new raid and Tower attempts likewise add 5s before combat. Advance the clock when offline; never replay planning or reward a fight twice after refresh. No real five-second computation or server sleep.

- [x] Unit-test healer-first, damage-dealer-next, boss/tank-last, assassin cloth/backline preferences, and unreachable fallback symmetrically.
- [x] Integrate with team-combat pathing for Arena, personal Raid Boss and Tower; preserve taunts, cover and allied healer protection. Queen Ant is outside this scope.
- [x] Version encounter timing. Arena timeline, engine and view share window boundaries, distinguish combat from planning, and keep offline and online settlement identical. Raid and Tower save the planning phase and include it once in the end timestamp.
- [x] Render the same planning bar across the three modes and test first frame, 4,999 ms, 5,000 ms, combat end, reload, offline catch-up and grandfathered saves. Semantically disable any legacy UI that duplicates it.
- [ ] Run focused compatibility/browser tests and exact GitHub checks; do not activate without the separate reviewed release gate.

## Release boundary

This compatibility package intentionally leaves NEW_TEAM_FOCUS undefined. Deploy and verify the prerequisite combat and unified-board changes, then rebase this draft and verify an exact build before enabling the one-line switch in a separate release. The prior game reader rejects a marked Arena, personal raid, or Tower save instead of silently resettling it with old rules. The draft reader accepts those three and preserves their saved planning phase. The draft depends on #321 and #324, neither to be merged or activated on this draft's authority. Queen Ant remains outside the new tactic timing.
