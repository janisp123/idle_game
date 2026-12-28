// Single set of role shapes for the Arena roster and replay.
export const ARENA_ROLE_ICONS=Object.freeze({
 tank:Object.freeze({label:"Tank",path:"M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5Z"}),
 melee:Object.freeze({label:"Melee",path:"M3 21 21 3M3 3 21 21M3 15l6 6M15 3l6 6"}),
 ranged:Object.freeze({label:"Archer",path:"M8 3Q22 12 8 21V3M3 12h19m-4-4 4 4-4 4"}),
 mage:Object.freeze({label:"Mage",path:"M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"}),
 healer:Object.freeze({label:"Healer",path:"M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"}),
 support:Object.freeze({label:"Support",path:"M9 18V5l12-2v13M9 18c0 4-7 4-7 0s7-4 7 0M21 16c0 4-7 4-7 0s7-4 7 0"}),
 summoner:Object.freeze({label:"Summoner",path:"M12 2l9 10-9 10L3 12Z M12 7v10M7 12h10"})
});
export const arenaRoleIcon=role=>Object.hasOwn(ARENA_ROLE_ICONS,role)?ARENA_ROLE_ICONS[role]:null;

// The monster glyph belongs to the shared fight board, not the Arena player-role registry.
export const MONSTER_ROLE_ICON=Object.freeze({label:"Monster",path:"M3 19 6 7l4 4 2-7 2 7 4-4 3 12M6 17l3 2m6 0 3-2M9 13h.1m5.9 0h.1"});
export const battleRoleIcon=role=>role==="monster"?MONSTER_ROLE_ICON:arenaRoleIcon(role);
