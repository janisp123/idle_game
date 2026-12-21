# Arena tactics
1. Add one reusable grid policy (cardinal distance, solid cover, zone-specific layout) and role/taunt policy. Verify legal reach, map connectivity and role priorities in the existing Arena tests.
2. Apply only to new frozen Arena bouts. Keep legacy settlement deterministic, leave raids/tower unchanged, and render the same terrain and taunts in replay.
3. Run focused tests, required GitHub checks, and verify exact assets live. No schema, account, or VPS configuration changes. Numeric fine tuning can follow playtesting.
