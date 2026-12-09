"""Version 1 Queen Ant: bounded, deterministic raid-only combat."""
from random import Random

BOSS_ID = "enemy:0"
WIDTH, HEIGHT = 10, 7
MAX_ROUNDS = 24
FIRST_MAX_HP = 80_025  # Fifty times reference median of 1,600.5.
# Health, attack, range, active role action. All alpha stats ignore gear and XP.
PROFILES = {
    "tank": (125, 10, 1, 0), "melee": (85, 24, 1, 0),
    "ranged": (64, 18, 3, 0), "mage": (60, 22, 3, 0),
    "healer": (70, 8, 3, 19), "support": (75, 12, 3, 3),
    "summoner": (66, 16, 3, 0), "recruit": (78, 14, 1, 0),
}


def raid_party(party):
    if (type(party) not in (tuple, list) or not 1 <= len(party) <= HEIGHT
            or any(type(role) is not str or role not in PROFILES for role in party)):
        raise ValueError("invalid_party")
    return tuple(party)


def distance(a, b):
    # Manhattan distance between the nearest cells of two footprints.
    aa, bb = a["size"] - 1, b["size"] - 1
    return (max(a["x"] - b["x"] - bb, b["x"] - a["x"] - aa, 0)
            + max(a["y"] - b["y"] - bb, b["y"] - a["y"] - aa, 0))


def unit(x, y, hp, size=1, max_hp=None):
    return {"x": x, "y": y, "hp": hp, "maxHP": max_hp or hp, "size": size}


def move(units, actor_id, target):
    actor = units[actor_id]
    old = distance(actor, target)
    options = []
    for dx, dy in ((1, 0), (0, -1), (0, 1), (-1, 0)):
        candidate = {**actor, "x": actor["x"] + dx, "y": actor["y"] + dy}
        x, y, size = candidate["x"], candidate["y"], candidate["size"]
        if (0 <= x <= WIDTH-size and 0 <= y <= HEIGHT-size
                and all(distance(candidate, unit_) > 0 for key, unit_ in units.items()
                        if key != actor_id and unit_["hp"])
                and distance(candidate, target) < old):
            options.append(candidate)
    if not options:
        return False
    actor.update(options[0])
    return True


def attack(party, seed, hp, max_hp=FIRST_MAX_HP):
    party = raid_party(party)
    if type(hp) is not int or type(max_hp) is not int or not 0 < hp <= max_hp:
        raise ValueError("invalid_boss_hp")
    rng = Random(seed)
    player_ids = [f"player:{i}" for i in range(len(party))]
    roles = dict(zip(player_ids, party))
    units = {id_: unit(2, y + (HEIGHT-len(party))//2, PROFILES[role][0])
             for y, (id_, role) in enumerate(roles.items())}
    boss = units[BOSS_ID] = unit(5, 1, hp, 3, max_hp)
    formation = [{"id": id_, "side": "player", "role": role}
                 for id_, role in roles.items()] + [{"id": BOSS_ID, "side": "enemy", "size": 3}]
    names = {id_: f"Fighter {i+1} · {role.title()}" for i, (id_, role) in enumerate(roles.items())}
    names[BOSS_ID] = "Queen Ant"
    events = []

    def frame(actor=None, target=None, damage=0, healing=0):
        events.append({"actor": actor, "target": target, "damage": damage, "healing": healing,
                       "vitals": {key: value.copy() for key, value in units.items()}})

    frame()
    for _ in range(MAX_ROUNDS):
        live = [i for i in player_ids if units[i]["hp"]]
        if not live or not boss["hp"]:
            break
        for id_ in live:
            actor = units[id_]
            role = roles[id_]
            _, power, reach, ability = PROFILES[role]
            eligible = [i for i in live if distance(actor, units[i]) <= reach and units[i]["hp"] < units[i]["maxHP"]]
            if role == "healer" and eligible:
                chosen = min(eligible, key=lambda i: units[i]["hp"]/units[i]["maxHP"])
                target = units[chosen]
                amount = min(ability, target["maxHP"] - target["hp"])
                target["hp"] += amount
                frame(id_, chosen, healing=amount)
            elif 0 < distance(actor, boss) <= reach:
                buff = sum(PROFILES["support"][3] for i in live if i != id_ and roles[i] == "support")
                amount = min(boss["hp"], power + rng.randrange(5) + buff)
                boss["hp"] -= amount
                frame(id_, BOSS_ID, damage=amount)
                if not boss["hp"]:
                    break
            elif move(units, id_, boss):
                frame(id_)
        if not boss["hp"]:
            break
        adjacent = [i for i in live if distance(boss, units[i]) == 1]
        if adjacent:
            i = min(adjacent, key=lambda i: roles[i] != "tank")
            amount = min(units[i]["hp"], (24 if roles[i] == "tank" else 38) + rng.randrange(7))
            units[i]["hp"] -= amount
            frame(BOSS_ID, i, damage=amount)
        else:
            for i in sorted(live, key=lambda i: distance(boss, units[i])):
                if move(units, BOSS_ID, units[i]):
                    frame(BOSS_ID)
                    break
    return {"damage": hp - boss["hp"], "board": {"boardWidth": WIDTH, "boardHeight": HEIGHT,
                                                  "formation": formation, "names": names, "events": events}}
