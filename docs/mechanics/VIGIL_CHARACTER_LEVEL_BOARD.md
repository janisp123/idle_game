# Character Level leaderboard: first offline slice

Scope: first opt-in alpha board after permanent names. Do not depend on PvP.
Rank each verified account by its highest unlocked fighter's Character Level
(recruitment), not Fighting, class mastery or account age. Use only its
permanent public name, the level and the display position. Let players opt out;
setting a public name for a clan is not leaderboard consent.

The server owns the account/save binding but currently accepts browser-generated
save contents. Label this an **alpha board based on synced saves**, not an
anti-cheat or competitive result. No prizes. This parser is a bounded validator
and intentionally does not authenticate progression. Do not copy browser
snapshots to a public response or log them.

Next: use a small opt-in projection separate from private saves. Read a fixed
top-page limit with stable tie ordering and explicit empty state. Compute a
player's display level from its own accepted save, not a score submitted to the
board. Remove the public entry immediately on opt-out. Reuse the same account
identity and verified-name relation; do not expose email, an ID, last seen,
clan information or any other save fields. No live change, schema merge,
analytics or PvP work in this slice.
