from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.test import Client, TestCase, TransactionTestCase
from django.utils import timezone

from vigil_lab.models import PlayerSave
from vigil_lab.tests import account
from . import queue
from .models import Match, QueueGate, Ticket


class QueueTests(TestCase):
    def setUp(self):
        self.a, self.b, self.c = (account(f"fixture-pvp-{i}@example.test") for i in range(3))
        self.clients = [Client(), Client(), Client()]
        for c, u in zip(self.clients, [self.a, self.b, self.c]):
            c.force_login(u)

    def test_wait_cancel_expiry_and_no_self_match(self):
        a,b,_ = self.clients
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertEqual(Ticket.objects.count(), 1)
        self.assertEqual(a.delete("/api/pvp/queue/").json(), {"state":"not_queued"})
        self.assertEqual(b.post("/api/pvp/queue/").json(), {"state":"waiting"})
        Ticket.objects.filter(user=self.b).update(expires_at=timezone.now())
        self.assertEqual(a.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertFalse(Match.objects.exists())
        self.a.emailaddress_set.update(verified=False)
        self.assertEqual(b.post("/api/pvp/queue/").json(), {"state":"waiting"})
        self.assertFalse(Match.objects.exists())

    def test_one_match_private_and_deduplicated(self):
        a,b,c = self.clients
        a.post("/api/pvp/queue/")
        matched = b.post("/api/pvp/queue/").json()
        self.assertEqual(set(matched), {"state","match"})
        self.assertEqual(matched["state"], "matched")
        self.assertEqual(a.get("/api/pvp/queue/").json(), matched)
        self.assertEqual(b.post("/api/pvp/queue/").json(), matched)
        self.assertEqual(b.delete("/api/pvp/queue/").json(), matched)
        url = f"/api/pvp/match/{matched['match']}/"
        self.assertEqual(a.get(url).json(), {"state":"paired","match":matched["match"]})
        self.assertEqual(c.get(url).status_code, 404)
        self.assertEqual(Client().get(url).status_code, 401)
        self.assertEqual(Client().post("/api/pvp/queue/").status_code, 401)
        self.assertEqual(Match.objects.count(), 1)
        self.assertFalse(PlayerSave.objects.exists())

    def test_random_draw_includes_all_distinct_waiters(self):
        now=timezone.now()
        Ticket.objects.bulk_create([Ticket(user=u,expires_at=now+queue.QUEUE_TTL) for u in (self.a,self.b)])
        def pick(size):
            self.assertEqual(size, 2)
            return 1
        self.assertEqual(queue.join(self.c,pick)["state"], "matched")
        self.assertEqual(Match.objects.get().first_id, self.b.pk)
        self.assertEqual(queue.status(self.a), {"state":"waiting"})

    def test_queue_mutations_require_csrf(self):
        client=Client(enforce_csrf_checks=True)
        client.force_login(self.a)
        self.assertEqual(client.post("/api/pvp/queue/").status_code,403)
        self.assertEqual(client.delete("/api/pvp/queue/").status_code,403)
        self.assertFalse(Ticket.objects.exists())


class ConcurrentQueueTests(TransactionTestCase):
    def test_simultaneous_joins_never_double_assign(self):
        if connection.vendor == "sqlite" and "mode=memory" in str(connection.settings_dict["NAME"]):
            self.skipTest("Run with a file-backed test DB or disposable PostgreSQL.")
        QueueGate.objects.get_or_create(pk=1)
        ids=[account(f"fixture-race-{i}@example.test").pk for i in range(4)]
        barrier=Barrier(len(ids))
        def request(pk):
            close_old_connections()
            try:
                user=get_user_model().objects.get(pk=pk)
                barrier.wait(timeout=10)
                return queue.join(user)
            finally:
                close_old_connections()
        with ThreadPoolExecutor(max_workers=4) as executor:
            list(executor.map(request,ids))
        self.assertEqual(Match.objects.count(),2)
        users=[pk for pair in Match.objects.values_list("first_id","second_id") for pk in pair]
        self.assertCountEqual(users,ids)
        self.assertEqual(Ticket.objects.filter(match__isnull=False).count(),4)
