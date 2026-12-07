"""One focused concurrency check using the existing disposable Postgres fixture."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.db import connection, connections
from django.test import Client, TransactionTestCase
from django.urls import reverse

from .models import Clan, ClanApplication, ClanMember


@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL")
class ClanConcurrentApprovalTest(TransactionTestCase):
    def test_two_leader_clicks_create_exactly_one_member(self):
        def verified_account(name):
            email = f"{name}@example.test"
            u = get_user_model().objects.create_user(username=name, email=email)
            EmailAddress.objects.update_or_create(
                user=u, email=email, defaults={"verified": True, "primary": True},
            )
            return u

        leader = verified_account("leader")
        recruit = verified_account("recruit")
        clan = Clan.objects.create(name="AshVigil", owner=leader)
        ClanMember.objects.create(clan=clan, account=leader, player_name="Leader")
        application = ClanApplication.objects.create(clan=clan, account=recruit, player_name="Scout")
        review = reverse("vigil_clans:decide", args=[clan.pk, application.pk])
        clients = [Client(), Client()]
        for client in clients:
            client.force_login(leader)
        barrier = Barrier(2, timeout=5)

        def accept(client):
            try:
                barrier.wait()
                return client.post(review, {"decision": "accept"})["Location"]
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = list(pool.map(accept, clients))
        self.assertCountEqual(outcomes, [
            reverse("vigil_clans:detail", args=[clan.pk]), reverse("vigil_clans:directory"),
        ])
        self.assertEqual(clan.members.filter(account=recruit).count(), 1)
        self.assertFalse(ClanApplication.objects.filter(account=recruit).exists())


@skipUnless(connection.vendor == "postgresql", "requires disposable PostgreSQL")
class PlayerNameRaceTest(TransactionTestCase):
    def test_two_accounts_cannot_claim_case_variants_simultaneously(self):
        from vigil_lab.models import PublicPlayerName
        from vigil_lab.player_names import NameClaimError, claim_player_name

        users = [get_user_model().objects.create_user(username=f"user{i}") for i in range(2)]
        barrier = Barrier(2, timeout=5)

        def claim(pair):
            user, name = pair
            try:
                barrier.wait()
                return claim_player_name(user.pk, name).lower()
            except NameClaimError as exc:
                return str(exc)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            result = list(pool.map(claim, zip(users, ["IronWarden", "ironwarden"])))
        self.assertCountEqual(result, ["ironwarden", "player_name_taken"])
        self.assertEqual(PublicPlayerName.objects.filter(canonical_name="ironwarden").count(), 1)
