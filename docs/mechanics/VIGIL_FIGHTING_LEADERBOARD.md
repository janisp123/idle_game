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
