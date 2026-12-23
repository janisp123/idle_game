"""Disposable workers and invented accounts only."""
import json
from datetime import timedelta
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import RequestFactory, SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from . import inactivity
from .management.commands import prune_inactive_clan_members as prune
from .models import Clan, ClanMember


class PreviewTests(TestCase):
    def setUp(self):
        self.stale = timezone.now() - timedelta(days=8)
        self.leader = get_user_model().objects.create_user(username="leader")
        self.clan = Clan.objects.create(name="Meadow", owner=self.leader, auto_remove_inactive=True)
        self.member = self.add("member")

    def add(self, name):
        user = get_user_model().objects.create_user(username=name)
        return ClanMember.objects.create(clan=self.clan, account=user, last_seen_at=self.stale)

    def test_preview_error_prevents_any_deletions(self):
        with patch.object(prune, "preview", side_effect=RuntimeError), patch.object(prune, "remove_previewed") as apply:
            with self.assertRaises(RuntimeError):
                call_command("prune_inactive_clan_members", apply=True, stdout=StringIO())
            apply.assert_not_called()
        self.assertTrue(ClanMember.objects.filter(pk=self.member.pk).exists())

    def test_new_login_presence_or_membership_between_phases(self):
        login = self.add("login")
        returning = self.add("returning")
        rejoin = self.add("rejoin")
        cutoff = timezone.now() - prune.INACTIVE_FOR
        rows = prune.preview(cutoff)
        self.assertEqual(len(rows), 4)
        get_user_model().objects.filter(pk=login.account_id).update(last_login=cutoff)
        ClanMember.objects.filter(pk=returning.pk).update(last_seen_at=cutoff)
        user = rejoin.account
        rejoin.delete()
        ClanMember.objects.create(account=user, clan=self.clan, last_seen_at=self.stale)
        self.add("late")
        self.assertEqual(prune.remove_previewed(rows, cutoff), 1)
        self.assertFalse(ClanMember.objects.filter(pk=self.member.pk).exists())
        self.assertEqual(ClanMember.objects.count(), 4)
        self.assertEqual(prune.remove_previewed(rows, cutoff), 0)

    def test_no_removal_after_clan_settings_or_owner_change(self):
        cutoff = timezone.now() - prune.INACTIVE_FOR
        rows = prune.preview(cutoff)
        for enabled, owner in ((False, self.leader), (True, None), (True, self.member.account)):
            Clan.objects.filter(pk=self.clan.pk).update(auto_remove_inactive=enabled, owner=owner)
            self.assertEqual(prune.remove_previewed(rows, cutoff), 0)
            self.assertEqual(prune.preview(cutoff), ())
        self.assertTrue(ClanMember.objects.filter(pk=self.member.pk).exists())


class TimerTests(SimpleTestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        loc = patch.object(inactivity, "DIRECTORY", Path(tmp.name) / "clock")
        loc.start()
        self.addCleanup(loc.stop)
        self.now = 70000
        clock = patch.object(inactivity, "time")
        clock.start().monotonic.side_effect = lambda: self.now
        self.addCleanup(clock.stop)

    def status(self, value):
        request = RequestFactory().get("/health/clan-inactivity/")
        result = inactivity.status(request)
        self.assertEqual(json.loads(result.content), {"status": value})
        self.assertIn("no-store", result.headers["Cache-Control"])

    def test_lock_across_workers_once_per_hour_status_expires(self):
        self.status("pending")
        self.assertFalse(inactivity.DIRECTORY.exists())
        with patch.object(inactivity, "_check_memberships") as work:
            work.side_effect = lambda: self.assertFalse(inactivity.run_if_due())
            self.assertTrue(inactivity.run_if_due())
            self.status("ok")
            self.now += 3599
            self.assertFalse(inactivity.run_if_due())
            work.assert_called_once()
            self.now += 1
            self.assertTrue(inactivity.run_if_due())
            self.assertEqual(work.call_count, 2)
            self.now += 4000
            self.status("pending")
            self.assertEqual(work.call_count, 2)

    def test_failure_does_not_record_success_or_suppress_retry(self):
        with patch.object(inactivity, "_check_memberships", side_effect=[RuntimeError, None]):
            with self.assertRaises(RuntimeError):
                inactivity.run_if_due()
            self.status("pending")
            self.assertTrue(inactivity.run_if_due())
            self.status("ok")

    def test_worker_only_starts_once_for_pilot_clans(self):
        with patch.object(inactivity, "_worker", None), patch.object(inactivity.threading, "Thread") as thread, \
                patch.object(inactivity, "connection") as db:
            db.vendor = "postgresql"
            inactivity.start_worker()
            thread.assert_not_called()
            with override_settings(SETTINGS_MODULE="vigil_lab.pilot_settings", VIGIL_PUBLIC_SIGNUP=True,
                                   VIGIL_PUBLIC_CLANS=True):
                inactivity.start_worker()
                inactivity.start_worker()
            thread.assert_called_once()
            thread.return_value.start.assert_called_once()

    def test_private_connection_closed_on_timeout(self):
        with patch.object(inactivity, "connection"), patch.object(inactivity, "connections") as db, \
                patch.object(inactivity, "call_command", side_effect=RuntimeError) as run:
            with self.assertRaises(RuntimeError):
                inactivity._check_memberships()
            db.close_all.assert_called_once()
            self.assertEqual(run.call_args.args, ("prune_inactive_clan_members",))
            self.assertIs(run.call_args.kwargs["apply"], True)




class PostgresWorkerTests(TransactionTestCase):
    def test_exact_thread_command_on_disposable_postgres(self):
        from concurrent.futures import ThreadPoolExecutor
        from django.db import connection

        if connection.vendor != "postgresql":
            self.skipTest("Disposable PostgreSQL worker check")
        leader = get_user_model().objects.create_user(username="hourlyleader")
        user = get_user_model().objects.create_user(username="hourlymember")
        clan = Clan.objects.create(name="Hourly", owner=leader, auto_remove_inactive=True)
        for account in (leader, user):
            ClanMember.objects.create(clan=clan, account=account, last_seen_at=timezone.now() - timedelta(days=8))
        with ThreadPoolExecutor(max_workers=1) as pool:
            pool.submit(inactivity._check_memberships).result(timeout=30)
        self.assertEqual(list(ClanMember.objects.values_list("account_id", flat=True)), [leader.pk])
        self.assertTrue(get_user_model().objects.filter(pk=user.pk).exists())
