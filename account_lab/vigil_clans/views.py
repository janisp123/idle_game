import re

from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.contrib.auth import get_user_model
from django.core.paginator import Paginator
from django.db import IntegrityError, transaction
from django.db.models import Count
from django.db.models.functions import Lower
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from vigil_lab.models import PlayerSave
from vigil_lab.views import verified

from .models import NAME_LENGTH, NAME_PATTERN, Clan, ClanMember

MIN_FIGHTING_LEVEL = 10


def saved_fighting_level(owner):
    snapshot = PlayerSave.objects.filter(owner_id=owner, revision__gt=0).values_list("snapshot", flat=True).first()
    if not isinstance(snapshot, dict) or snapshot.get("arenaOnly") is not True:
        return None
    skills = snapshot.get("skills")
    fighting = skills.get("fighting") if isinstance(skills, dict) else None
    level = fighting.get("level") if isinstance(fighting, dict) else None
    return level if type(level) is int and 1 <= level < 2**53 else None


def account_lock(owner):
    # Same per-account lock as the save API, also serializing clan mutations.
    get_user_model().objects.select_for_update().get(pk=owner)


@never_cache
@require_GET
@login_required
def directory(request):
    if not verified(request):
        return redirect("account_email_verification_sent")
    membership = ClanMember.objects.filter(account=request.user).select_related("clan").first()
    clans = Clan.objects.annotate(member_count=Count("members")).order_by(Lower("name"), "pk")
    return render(request, "vigil_clans/directory.html", {
        "clans": Paginator(clans, 24).get_page(request.GET.get("page")),
        "membership": membership,
        "max_name": NAME_LENGTH,
        "min_level": MIN_FIGHTING_LEVEL,
        "level": saved_fighting_level(request.user.pk),
    })


def post_error(request, message):
    messages.error(request, message)
    return redirect("vigil_clans:directory")


@never_cache
@require_POST
@login_required
def create(request):
    if not verified(request):
        return redirect("account_email_verification_sent")
    names = request.POST.getlist("name")
    if len(names) != 1 or re.fullmatch(NAME_PATTERN, names[0]) is None:
        return post_error(request, "Use 1–24 letters or numbers. No spaces or symbols.")
    name = names[0]
    owner = request.user.pk
    with transaction.atomic():
        account_lock(owner)
        if ClanMember.objects.filter(account_id=owner).exists():
            return post_error(request, "You’re already in a clan.")
        if (saved_fighting_level(owner) or 0) < MIN_FIGHTING_LEVEL:
            return post_error(request, "Reach Fighting level 10 and sync your save first.")
        try:
            # Leave the outer transaction usable after a case-insensitive name collision.
            with transaction.atomic():
                clan = Clan.objects.create(name=name, owner_id=owner)
                ClanMember.objects.create(clan=clan, account_id=owner)
        except IntegrityError:
            if Clan.objects.filter(name__iexact=name).exists():
                return post_error(request, "That clan name is already taken.")
            raise
    messages.success(request, "Your clan is ready.")
    return redirect("vigil_clans:directory")


@never_cache
@require_POST
@login_required
def join(request, clan_id):
    if not verified(request):
        return redirect("account_email_verification_sent")
    owner = request.user.pk
    with transaction.atomic():
        account_lock(owner)
        if ClanMember.objects.filter(account_id=owner).exists():
            return post_error(request, "You’re already in a clan.")
        clan = Clan.objects.filter(pk=clan_id).first()
        if clan is None:
            return post_error(request, "That clan is no longer available.")
        ClanMember.objects.create(clan=clan, account_id=owner)
    messages.success(request, "You joined the clan.")
    return redirect("vigil_clans:directory")


@never_cache
@require_POST
@login_required
def leave(request):
    if not verified(request):
        return redirect("account_email_verification_sent")
    owner = request.user.pk
    with transaction.atomic():
        account_lock(owner)
        membership = ClanMember.objects.filter(account_id=owner).select_related("clan").first()
        if membership is None:
            return post_error(request, "You’re not in a clan.")
        if membership.clan.owner_id == owner:
            return post_error(request, "Founders can’t leave until ownership transfer is available.")
        membership.delete()
    messages.success(request, "You left the clan.")
    return redirect("vigil_clans:directory")
