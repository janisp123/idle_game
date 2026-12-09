# Ranked challenges: disposable alpha candidate

Requester-approved direction: ten solo attacks and three clan attacks per UTC day. Defense costs nothing. Separate ladders; beating a higher-ranked opponent switches your places. A loss, draw, or win over a lower-ranked opponent does not change ranks. The opponent need not be online; use their enrolled lineup, never a bot.

## Scope of this candidate

- Account-backed, explicit disposable enrollment. Clan Wars uses the current opted-in lineups of a clan's members in stable membership order. The owner selects the opponent; officers do not get attack rights automatically. New clans enter at the bottom. The preview rejects wars over 24 lineups per side rather than silently truncating them; production size, ordering and participation UX still need confirmation.
- The shared team engine runs with standard initial stats, gear and teamwork. Ranked entrants choose class IDs; no character XP, browser HP, gear values, randomness or predicted winner is accepted from a player. This is not a rebalance of existing PvE. A solo match and the first leg of every clan war start at full HP. Surviving HP carries only between legs of the same war; equipment and combat effects reset each leg. An unresolved surviving leg yields a draw.
- A trusted server-side handler resolves the match and persists the receipt, check and rank swap in one per-ladder transaction. A successful replay of the same request returns the first receipt and never spends again. Invalid commands, invalid rivals and engine failures do not spend. The initial prototype uses a timeout-bounded one-shot local Node worker (fixed entry point, JSON binding, no shell). No progression or rewards are written.
- Start only in disposable settings (`vigil_lab.ranked_lab_settings`). The live URLconf, live Dockerfile and release refs deliberately do not activate or depend on ranked.
- Reference: [Lost Vault's Starter Guide](https://lost-vault.com/guide) confirms the action is selected from a list of real opponents, and clan matches run automatically. Its daily limits are not the ones used here; the 10/3 split is this project's decision.

## Steps before live

1. Rehearse concurrent requests and rank swaps on disposable PostgreSQL; validate backup, rollback and signup/privacy regression; time the largest war. Per-ladder serialization is only for the alpha preview. If worker times approach request timeouts, move combat outside the locked transaction and reserve/settle through a durable worker.
2. Review and pin an isolated Node runtime or reviewed worker for the live account service. Build the production entries and real touch-friendly lineup picker; hand recorded playback to the existing shared fight board rather than adding a second board. Review opt-in and withdrawal, season resets/retention, clan bounds, fairness and no-show rules for alpha.
3. Separately approve and execute the additive schema and runtime rollout with feature off. Then enable and verify solo; enable Clan Wars separately with current eligible rosters, daily cap and read-only public checks.
