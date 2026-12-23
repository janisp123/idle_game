"""Private metadata in the account's existing save row, outside the sync API."""
from django.core.signing import BadSignature, Signer

POINTS_KEY = "vigilServerArenaV1"
CLAN_POINTS_KEY = "vigilServerClanArenaV1"
PRIVATE = (POINTS_KEY, CLAN_POINTS_KEY)
START = 1000


def visible_save(snapshot):
    if not isinstance(snapshot, dict) or not any(key in snapshot for key in PRIVATE):
        return snapshot
    return {key: value for key, value in snapshot.items() if key not in PRIVATE}


def preserve_points(stored, incoming):
    # The caller already holds the account lock used by sync and boss payouts.
    # Older tabs send a complete replacement snapshot with no server fields.
    incoming = visible_save(incoming)
    if isinstance(stored, dict):
        for key in PRIVATE:
            if key in stored:
                incoming[key] = stored[key]
    return incoming


def stamp(owner, points):
    # A pre-release save could contain arbitrary untrusted JSON. Never let
    # a pre-populated field, including one copied from a rival, confer points.
    return Signer(salt="vigil.arena.rating.v1").sign(f"{owner}/{points}")


def points_for(owner, token):
    if isinstance(token, str) and len(token) < 128 and token.isascii():
        try:
            account, points = Signer(salt="vigil.arena.rating.v1").unsign(token).split("/")
            if account == str(owner) and points.isdecimal() and len(points) <= 10:
                return int(points)
        except (BadSignature, ValueError):
            pass
    return START


# The founder cannot leave or transfer ownership in the current game. Each
# clan's score is bound to the clan and founder and never to the challenger.
# Move this field under both account locks if ownership transfer is added.
def clan_stamp(clan_id, founder_id, points):
    return Signer(salt="vigil.clan.rating.v1").sign(f"{clan_id}/{founder_id}/{points}")


def clan_points(clan_id, founder_id, raw):
    if isinstance(raw, str) and len(raw) < 160 and raw.isascii():
        try:
            clan, founder, points = Signer(salt="vigil.clan.rating.v1").unsign(raw).split("/")
            if (clan == str(clan_id) and founder == str(founder_id)
                    and points.isdecimal() and len(points) <= 10):
                return int(points)
        except (BadSignature, ValueError):
            pass
    return START
