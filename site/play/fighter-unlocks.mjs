// Existing frozen battles have no marker and keep their original rules.
export const STANCE_UNLOCK_LEVEL=5;
export const MAIN_CLASS_LEVEL=10;
export const SPECIALIZATION_LEVEL=30;
export const frozenStanceUnlockLevel=s=>s.earlyUnlocks===true?STANCE_UNLOCK_LEVEL:10;
export const frozenMainClassLevel=s=>s.earlyUnlocks===true?MAIN_CLASS_LEVEL:20;
