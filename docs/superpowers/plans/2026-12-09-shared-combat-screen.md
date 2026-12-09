# One combat screen

Arena, personal raids, Tower, and World Boss attacks all draw in the same main battle card using one SVG renderer. Keep roster, difficulty, and progress displays mode-specific. Keep World Boss status/attack controls in its panel; an attack or replay switches the main board to Queen Ant. Return to Arena restores its current frame; Arena sim continues exactly as before during World Boss replay. Keep the existing server attack endpoint, cooldowns, rewards, and saved fight behavior unchanged. Never start multiple player-controlled modes at once. No game timing or XP changes; the separate team planning draft can reuse this board.

- Test one mounted SVG and stale-frame rejection when rotating views.
- Route each fight through labeled model ports feeding that one SVG; provide an accessible return to Arena.
- Exercise all modes in browser tests, including a real disposable authenticated Queen Ant attack, replay, and return.
