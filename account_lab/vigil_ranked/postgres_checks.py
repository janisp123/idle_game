"""Concurrent mutations against the disposable private-socket database only."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.test import TransactionTestCase

from vigil_lab.player_names import claim_player_name

from . import service
from .models import Entry, Match


@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL locking semantics")
class RankedConcurrencyTests(TransactionTestCase):
    def setUp(self):
        def person(name):
            account = get_user_model().objects.create_user(username=name, email=f"{name}@example.test")
            EmailAddress.objects.update_or_create(user=account, email=account.email, defaults={"verified": True, "primary": True})
            claim_player_name(account.pk, name)
            return account

        self.defender, self.attacker = person("RankDef"), person("RankAtk")
        self.target = service.enroll(self.defender, "solo", ["oathkeeper"])
        service.enroll(self.attacker, "solo", ["oathkeeper"])

    def attempt(self, key, gate=None):
        close_old_connections()
        try:
            if gate:
                gate.wait(timeout=10)
            try:
                return service.challenge(self.attacker, "solo", self.target.pk, key).pk
            except service.Rejection as exc:
                if str(exc) != "Daily attack limit reached.":
                    raise
                return None
        finally:
            close_old_connections()

    @patch("vigil_ranked.service.resolve", return_value="victory")
    def test_same_request_races_once_and_ranks_remain_unique(self, resolve):
        gate = Barrier(2)
        with ThreadPoolExecutor(max_workers=2) as workers:
            futures = [workers.submit(self.attempt, "same", gate) for _ in range(2)]
            first, second = [f.result(timeout=20) for f in futures]
        self.assertEqual(first, second)
        self.assertEqual(resolve.call_count, 1)
        self.assertEqual(Match.objects.count(), 1)
        self.assertEqual(Entry.objects.get(account=self.attacker).rank, 1)
        self.assertEqual(Entry.objects.get(account=self.defender).rank, 2)

    @patch("vigil_ranked.service.resolve", return_value="defeat")
    def test_simultaneous_different_requests_cannot_exceed_limit(self, resolve):
        with ThreadPoolExecutor(max_workers=4) as workers:
            got = list(workers.map(self.attempt, [f"request-{i}" for i in range(12)]))
        self.assertEqual(sum(m is not None for m in got), 10)
        self.assertEqual(Match.objects.count(), 10)
        self.assertEqual(resolve.call_count, 10)
