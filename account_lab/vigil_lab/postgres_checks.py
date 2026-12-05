"""Concurrent HTTP save checks against the disposable PostgreSQL fixture."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless

from django.db import connection, connections
from django.test import Client, TransactionTestCase

from .models import PlayerSave
from .tests import account, login, save


@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL")
class SimultaneousSaveTests(TransactionTestCase):
    def test_only_one_device_can_win_first_and_following_save(self):
        player = account("concurrent-a@example.test")
        left, right = Client(), Client()
        login(left, player.email)
        login(right, player.email)

        for expected in (0, 1):
            with self.subTest(expected_revision=expected):
                before = [client.get("/api/save/").json() for client in (left, right)]
                self.assertEqual([state["revision"] for state in before], [expected, expected])
                simultaneous = Barrier(2, timeout=6)

                def write(client, state):
                    try:
                        simultaneous.wait()
                        response = save(client, state)
                        return response.status_code, response.json()
                    finally:
                        connections.close_all()

                with ThreadPoolExecutor(max_workers=2) as pool:
                    futures = [pool.submit(write, client, state)
                               for client, state in zip((left, right), before)]
                    outcomes = dict(future.result(timeout=15) for future in futures)
                self.assertEqual(set(outcomes), {200, 409})
                self.assertEqual(outcomes[200], {"revision": expected + 1})
                self.assertEqual(outcomes[409], {"error": "revision_conflict", "revision": expected + 1})
                saves = PlayerSave.objects.filter(owner=player)
                self.assertEqual(saves.count(), 1)
                self.assertEqual(saves.get().revision, expected + 1)
