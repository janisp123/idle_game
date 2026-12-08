# VIGIL-FIGHTING-LEADERBOARD-001

Fighting is the account's synced Fighting skill, not the level of any individual
fighter. Rank opted-in, active, verified accounts by Fighting level, highest
first; alphabetical public name breaks ties. Display only the public name and
level of the top 50. Existing accounts default to private, and players can
hide themselves immediately. No PvP or character-level rankings in this slice.

This is a casual alpha board. Its source is a client-reported save, not
authoritative combat results. It must not be used for rewards or competitive
claims. The read queries only opted-in candidates and retains at most 50
results in memory. An indexed, authoritative projection is a future option
if ranked play or a much larger audience calls for one.

**Release boundary:** application templates and a default-off additive
preference field require the reviewed app/migration release path. Do not
advance the static release independently if the server route is not live.
The change does not modify existing gameplay saves. Validate migration and
auth/visibility on synthetic data, then verify the route and matched build
after a separately approved live rollout.

## Rollout and rollback contract

- Apply only `vigil_lab.0003_fighting_board_visibility` after the existing player-name migration. The non-null Boolean has a database-level false default as well as an application default. The older app's name-claim INSERT omits the column; with no database default that INSERT fails after cutover, even though old rows were migrated successfully.
- Rehearse with synthetic accounts, a saved arena and a clan on the previous schema. Confirm exactly one forward migration, unchanged saves and membership, no initial listing, consent changes, and working old-app name creation against the new schema. Reuse the already available GitHub PostgreSQL check.
- Never reuse the previous player-name authorization or disable the ordinary deploy guard. A separately approved, pinned migration, exact app+asset artifacts and verified encrypted pre-deploy backup are required. No coordinated move of live builds before those checks pass.
- On application rollback, retain the additive column and existing data. Do not reverse a successful schema change or restore over live player saves as part of app rollback.

Offline rehearsal on the previous Clan Window app: the candidate applied exactly
one migration to a disposable SQLite database seeded with a name, save and clan.
The previous app still read all three and claimed a new name; the candidate
confirmed that name remained private. The prior candidate failed the same INSERT
regression before the database default was added. PostgreSQL coverage for the
regression is required in the account CI before rollout.
