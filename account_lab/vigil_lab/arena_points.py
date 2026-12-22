"""Private metadata in the account's existing save row, outside the sync API."""
from django.core.signing import BadSignature, Signer

POINTS_KEY = "vigilServerArenaV1"
START = 1000


def visible_save(snapshot):
    if not isinstance(snapshot, dict) or POINTS_KEY not in snapshot:
        return snapshot
    return {key: value for key, value in snapshot.items() if key != POINTS_KEY}


def preserve_points(stored, incoming):
    # The caller already holds the account lock used by sync and boss payouts.
    # Older tabs send a complete replacement snapshot with no server fields.
    incoming = visible_save(incoming)
    if isinstance(stored, dict) and POINTS_KEY in stored:
        incoming[POINTS_KEY] = stored[POINTS_KEY]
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
