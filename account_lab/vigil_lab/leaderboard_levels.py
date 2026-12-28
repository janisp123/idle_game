"""Normalize the saved highest character level for the alpha public board.

This does not prove that the browser played legitimately, grant a reward, or
make a name/snapshot public. Storage and opt-in are separate.
"""

SLOTS = tuple(f"member{n}" for n in range(1, 8))
MAX_LEVEL = 50


def highest_character_level(snapshot):
    """Return one bounded level, or None for a missing/malformed saved roster."""
    if (type(snapshot) is not dict or snapshot.get("arenaOnly") is not True
            or type(snapshot.get("managerVersion")) is not int
            or snapshot["managerVersion"] != 5):
        return None
    roster = snapshot.get("battleGroup")
    if type(roster) is not dict or len(roster) != len(SLOTS) or roster.keys() != set(SLOTS):
        return None
    best, locked = None, False
    for slot in SLOTS:
        member = roster[slot]
        recruitment = member.get("recruitment") if type(member) is dict else None
        if type(recruitment) is not dict or type(recruitment.get("active")) is not bool:
            return None
        level = recruitment.get("level")
        if type(level) is not int or not 1 <= level <= MAX_LEVEL:
            return None
        if not recruitment["active"]:
            if level != 1 or type(recruitment.get("xp")) is not int or recruitment["xp"] != 0:
                return None
            locked = True
        elif locked:
            return None
        else:
            best = max(best or 1, level)
    return best
