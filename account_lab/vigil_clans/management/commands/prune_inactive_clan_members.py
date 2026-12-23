from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from vigil_clans.models import Clan, ClanMember

INACTIVE_FOR = timedelta(days=7)


def preview(cutoff):
    """Finish the read-only pass before any writes. Freeze identities only in memory."""
    candidates = ClanMember.objects.filter(
        clan__auto_remove_inactive=True, clan__owner__isnull=False, last_seen_at__lt=cutoff,
    ).exclude(account_id=F("clan__owner_id")).filter(
        Q(account__last_login__lt=cutoff) | Q(account__last_login__isnull=True),
    ).order_by("pk")
    return tuple(candidates.values_list("pk", "account_id", "clan_id").iterator(chunk_size=200))


def remove_previewed(rows, cutoff):
    removed = 0
    # Match the order of the existing membership writes. A rejoin gets a new PK.
    for member_id, account_id, clan_id in rows:
        with transaction.atomic():
            user = get_user_model().objects.select_for_update().filter(pk=account_id).first()
            if user is None or (user.last_login is not None and user.last_login >= cutoff):
                continue
            clan = Clan.objects.select_for_update().filter(
                pk=clan_id, auto_remove_inactive=True, owner__isnull=False,
            ).exclude(owner_id=account_id).first()
            if clan is None:
                continue
            count, _ = ClanMember.objects.filter(
                pk=member_id, account_id=account_id, clan_id=clan.pk, last_seen_at__lt=cutoff,
            ).delete()
            removed += count
    return removed


class Command(BaseCommand):
    help = "Check clan members who have been inactive longer than seven days. Dry run by default."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true", help="Remove only eligible clan memberships.")

    def handle(self, *args, **options):
        if options["apply"] and not getattr(settings, "VIGIL_PUBLIC_CLANS", False) and (
            settings.ROOT_URLCONF != "vigil_lab.clan_lab_urls"
        ):
            raise CommandError("Clan removals require the explicitly enabled clan routes.")
        cutoff = timezone.now() - INACTIVE_FOR
        rows = preview(cutoff)
        self.stdout.write(f"Inactive clan memberships eligible: {len(rows)}")
        if not options["apply"]:
            return
        removed = remove_previewed(rows, cutoff)
        self.stdout.write(f"Inactive clan memberships removed: {removed}")
