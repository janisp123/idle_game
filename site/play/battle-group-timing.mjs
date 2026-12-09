import {planningMs} from "./team-focus.mjs";
// BATTLE-GROUP-001: owner-approved 10-second bouts, same 10% loss recovery.
export const GROUP_TIMELINE_VERSION=5;
export const GROUP_BOUT_MS=10_000;
export const GROUP_RECOVERY_MS=1_000;

export const groupBoutMs=s=>GROUP_BOUT_MS+planningMs(s?.teamFocus);
