# Clan Wars

The Clan Wars panel in the game and the Clan directory open the separate clan standings. Only the current clan founder or a member with the Officer role may issue a challenge. Members, non-members and the distinct General role can watch the rankings. No one has to accept a challenge or be online to defend.

## How a war works

- Each verified member with a synced Arena team enters once in the order they joined. One player fights one other player using their respective saved teams. A fresh war always starts at full HP.
- Each duel uses the ordinary [ranked Arena](RANKED_ARENA.md) engine, skills, terrain and teamwork. The winner stays and fights the next opposing member. Each fighter carries the exact HP left at the end of the last duel. A knocked-out fighter stays at zero. Heals can happen in combat. No healing takes place between duels.
- Both players leave on a mutual knockout. The last clan with a surviving player wins. Simultaneous final elimination and a duel reaching the simulation limit are draws. A limit never awards a win.
- Clan points start at 1,000. The same Elo calculation as player PvP applies once to the whole war. A level match transfers 16 points, with no transfer on a draw. Personal ratings, solo progression, XP, equipment, Barracks and coins stay unchanged.
- Watch the automatic Arena playback, advance a duel or skip to the report. Skipping has no effect on the result. Long replays may show fewer intermediate frames. Final positions and HP stay exact.

## Implementation and recovery

This applies the relay idea from the isolated #328 draft to current teams and the #372 scoring rules. A challenge submits only the rival clan name and one request identifier. The server chooses all rosters and random seeds. It holds the single existing worker slot during simulation and no player locks until settlement. The existing worker time and heap limits remain. Only the war route accepts up to 8 MiB of saved teams and 512 KiB of compact results. Out-of-budget wars fail without settlement or truncating teams.

The settlement locks accounts in order, then clans. It rechecks both founders, the initiating role and both member lists, and rereads the latest saves before writing both scores and one receipt in one transaction. Retry with the same request ID returns the same result during the existing one-hour retention window. No raw saves enter receipts. No new database tables or persistent chat connections.

Keep [#374](https://github.com/janisp123/idle_game/pull/374) as the rollback floor. It preserves the separate private scores through old-tab sync. The signed clan rating is bound to the clan and its current non-transferable founder. If ownership transfer becomes available, move the rating under lock. Never rewind player saves to roll back app code.

## Evidence

The focused Node suite covers uneven lineups, wounded winners on both sides, zero-HP carry, control matches, reconstructed replay endpoints, 32 members per clan and a healer stalemate. Run `node --max-old-space-size=96 --test tools/test_clan_war.mjs`. The two-app disposable Django suite `vigil_lab.pvp.test_wars` covers the role boundary, stale roster or role, forged input, private saves, atomic scoring, replay retries and cleanup. The browser check `vigil_lab.pvp.war_browser` exercises a 320-pixel phone, offline members, next duel, autoplay and skip. Use `vigil_lab.pvp.war_settings` only in the disposable account lab. The deployment pilot checks a real offline challenge in the built image. Production verification checks both build identifiers without starting a war for real players.
