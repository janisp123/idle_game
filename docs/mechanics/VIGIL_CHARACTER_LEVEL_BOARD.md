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

## Offline projection

Explicit consent creates one listing row tied to the permanent public name.
Opting out removes the row. The same account lock serializes changes with
save writes; a successful save refreshes only an existing listing and does
not add players. Malformed or missing roster data does not rank. The fixed
top 25 sorts by descending Character Level, then earliest listing and a
stable final tie-break. Queries return only public name and level.

No production URL or opt-in form is wired yet. The save hook stays off
unless `VIGIL_CHARACTER_LEVEL_BOARD` is enabled. Deploying the new table
requires its own database approval. No server-authoritative gameplay claim,
PvP ranking, rewards, email, or save details are included.
