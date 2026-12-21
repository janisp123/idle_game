import re
from datetime import timedelta

from django.apps import apps
from django.conf import settings
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.contrib.auth import get_user_model
from django.core.paginator import Paginator
from django.db import IntegrityError, transaction
from django.db.models import Count
from django.db.models.functions import Lower
from django.http import Http404, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from vigil_lab.models import PlayerSave
from vigil_lab.player_names import claimed_name
from vigil_lab.views import verified

from .models import MAX_FIGHTING_REQUIREMENT, NAME_LENGTH, NAME_PATTERN, Clan, ClanApplication, ClanBan, ClanMember

MIN_FIGHTING_LEVEL = 10
CLAN_BAN_DURATION = timedelta(days=7)
ROLE_ORDER = {role: i for i, role in enumerate(ClanMember.Role.values)}


def management_writes_enabled():
    return getattr(settings, "VIGIL_CLAN_MANAGEMENT_WRITES", False) is True



def active_bans(clan_id, account_id):
    return ClanBan.objects.filter(clan_id=clan_id, account_id=account_id, expires_at__gt=timezone.now())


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
    application = ClanApplication.objects.filter(account=request.user).select_related("clan").first()
    return render(request, "vigil_clans/directory.html", {
        "clans": Paginator(clans, 24).get_page(request.GET.get("page")),
        "membership": membership,
        "player_has_name": bool(claimed_name(request.user.pk)),
        "application": application,
        "max_name": NAME_LENGTH,
        "min_level": MIN_FIGHTING_LEVEL,
        "level": saved_fighting_level(request.user.pk),
    })


# Every real clan starts at level 1 with a level-zero Barracks.
CLAN_START_LEVEL = 1
BARRACKS_SLOTS_PER_LEVEL = 5


def barracks_progress(clan):
    if not getattr(settings, "VIGIL_CLAN_BARRACKS", False):
        return None
    version = getattr(settings, "VIGIL_CLAN_BARRACKS_VERSION", "")
    base = getattr(settings, "VIGIL_CLAN_BARRACKS_BASE_CAP", "")
    step = getattr(settings, "VIGIL_CLAN_BARRACKS_XP_STEP", "")
    if version != "linear-v1" or not all(
        isinstance(value, str) and re.fullmatch(r"[1-9][0-9]{0,8}", value)
        for value in (base, step)
    ):
        from django.core.exceptions import ImproperlyConfigured
        raise ImproperlyConfigured("Barracks requires an approved version, base capacity and XP step.")
    # While Barracks is the only building, every earned clan level belongs here.
    # Before enabling a second building or changing the curve, freeze this
    # historical credit and the last credited clan level under the Clan row lock.
    # Preserve earned capacity; don't switch policies while old writers can run.
    level = clan.world_boss_xp // int(step)
    return {
        "activeBuilding": "barracks",
        "barracksLevel": level,
        "memberCapacity": int(base) + BARRACKS_SLOTS_PER_LEVEL * level,
        "xpToNextLevel": int(step) - clan.world_boss_xp % int(step),
    }


def clan_is_full(locked_clan):
    progress = barracks_progress(locked_clan)
    return progress is not None and locked_clan.members.count() >= progress["memberCapacity"]


def clan_wars_rank(clan_id):
    visible = (getattr(settings, "VIGIL_PUBLIC_RANKED", False)
               or settings.ROOT_URLCONF == "vigil_lab.ranked_lab_urls")
    if not visible or not apps.is_installed("vigil_ranked"):
        return None
    entries = apps.get_model("vigil_ranked", "Entry")
    return entries.objects.filter(ladder_id="clan", clan_id=clan_id).values_list("rank", flat=True).first()


@never_cache
@require_GET
def my_clan(request):
    if not verified(request):
        return JsonResponse({"error": "verified_account_required"}, status=401)
    own = ClanMember.objects.filter(account=request.user).select_related("clan").first()
    if own is None:
        return JsonResponse({"clan": None})
    clan = {"name": own.clan.name, "level": CLAN_START_LEVEL, "rank": clan_wars_rank(own.clan_id)}
    progress = barracks_progress(own.clan)
    if progress is not None:
        clan.update(progress, level=CLAN_START_LEVEL + progress["barracksLevel"])
    if getattr(settings, "VIGIL_WORLD_BOSS_CLAN_XP", False):
        clan["worldBossXP"] = own.clan.world_boss_xp
    return JsonResponse({"clan": clan})


def public_player_name(member):
    # Never publish an unconfirmed old profile label, legacy alias, email or username.
    claim = getattr(member.account, "vigil_public_name", None)
    return (claim.display_name if claim else None) or "Player-" + salted_hmac(
        "vigil-clan-player-label", str(member.account_id), algorithm="sha256",
    ).hexdigest()[:10]


@never_cache
@require_GET
@login_required
def detail(request, clan_id):
    if not verified(request):
        return redirect("account_email_verification_sent")
    clan = get_object_or_404(Clan, pk=clan_id)
    members = Paginator(clan.members.select_related("account__vigil_public_name").order_by("pk"), 24).get_page(request.GET.get("page"))
    for member in members:
        member.public_name = public_player_name(member)
    owner = request.user.pk
    may_review = clan.owner_id == owner
    pending = None
    if may_review:
        pending = Paginator(
            clan.applications.filter(state=ClanApplication.State.PENDING).select_related("account__vigil_public_name").order_by("pk"), 24,
        ).get_page(request.GET.get("applications"))
        for entry in pending:
            entry.public_name = public_player_name(entry)
    application = ClanApplication.objects.filter(account_id=owner).first()
    return render(request, "vigil_clans/detail.html", {
        "clan": clan, "members": members, "pending": pending,
        "barracks": barracks_progress(clan),
        "ban_expires_at": active_bans(clan.pk, owner).values_list("expires_at", flat=True).first(),
        "application": application, "may_review": may_review,
        "may_manage": may_review and management_writes_enabled(),
        "player_has_name": bool(claimed_name(owner)),
        "has_clan": ClanMember.objects.filter(account_id=owner).exists(),
        "max_name": NAME_LENGTH, "max_fighting_requirement": MAX_FIGHTING_REQUIREMENT,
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
    player_name = claimed_name(request.user.pk)
    if player_name is None:
        messages.error(request, "Set your public player name once in Account.")
        return redirect("/account-lab/#accountPanel")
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
                ClanMember.objects.create(clan=clan, account_id=owner, player_name=player_name)
                ClanApplication.objects.filter(account_id=owner).delete()
        except IntegrityError:
            if Clan.objects.filter(name__iexact=name).exists():
                return post_error(request, "That clan name is already taken.")
            raise
    messages.success(request, "Your clan is ready.")
    return redirect("vigil_clans:directory")


@never_cache
@require_POST
@login_required
def apply(request, clan_id):
    if not verified(request):
        return redirect("account_email_verification_sent")
    player_name = claimed_name(request.user.pk)
    if player_name is None:
        messages.error(request, "Set your public player name once in Account.")
        return redirect("/account-lab/#accountPanel")
    applicant = request.user.pk
    with transaction.atomic():
        account_lock(applicant)
        if ClanMember.objects.filter(account_id=applicant).exists():
            return post_error(request, "You’re already in a clan.")
        clan = get_object_or_404(Clan.objects.select_for_update(), pk=clan_id)
        if active_bans(clan.pk, applicant).exists():
            return redirect("vigil_clans:detail", clan_id=clan_id)
        if ClanApplication.objects.filter(account_id=applicant, state=ClanApplication.State.PENDING).exists():
            return post_error(request, "You already have an application pending.")
        if clan.owner_id is None:
            return post_error(request, "This clan isn’t accepting applications.")
        instant = clan.recruitment == Clan.Recruitment.ANY or (
            clan.recruitment == Clan.Recruitment.FIGHTING
            and (saved_fighting_level(applicant) or 0) >= clan.minimum_fighting
        )
        if instant and clan_is_full(clan):
            return post_error(request, "This clan is full. Try again when a slot opens.")
        ClanApplication.objects.filter(account_id=applicant).delete()
        if instant:
            ClanMember.objects.create(clan=clan, account_id=applicant, player_name=player_name)
        else:
            ClanApplication.objects.create(account_id=applicant, clan=clan, player_name=player_name)
    messages.success(request, "You joined the clan." if instant else "Application sent to the clan leader.")
    return redirect("vigil_clans:detail", clan_id=clan_id)


@never_cache
@require_POST
@login_required
def withdraw(request):
    if not verified(request):
        return redirect("account_email_verification_sent")
    with transaction.atomic():
        account_lock(request.user.pk)
        deleted, _ = ClanApplication.objects.filter(
            account=request.user, state=ClanApplication.State.PENDING,
        ).delete()
    if deleted:
        messages.success(request, "Application withdrawn.")
    return redirect("vigil_clans:directory")


@never_cache
@require_POST
@login_required
def decide(request, clan_id, application_id):
    if not verified(request):
        return redirect("account_email_verification_sent")
    clan = get_object_or_404(Clan, pk=clan_id, owner=request.user)
    choices = request.POST.getlist("decision")
    if choices not in (["accept"], ["decline"]):
        return post_error(request, "Choose Accept or Decline.")
    candidate = ClanApplication.objects.filter(pk=application_id, clan=clan).values_list("account_id", flat=True).first()
    if candidate is None:
        return post_error(request, "That application is no longer pending.")
    with transaction.atomic():
        account_lock(candidate)
        clan = get_object_or_404(Clan.objects.select_for_update(), pk=clan_id, owner=request.user)
        application = ClanApplication.objects.filter(
            pk=application_id, clan=clan, account_id=candidate, state=ClanApplication.State.PENDING,
        ).first()
        if application is None:
            return post_error(request, "That application is no longer pending.")
        if choices == ["accept"]:
            if active_bans(clan.pk, candidate).exists():
                application.delete()
                return post_error(request, "That player is temporarily banned from this clan.")
            if ClanMember.objects.filter(account_id=candidate).exists():
                application.delete()
                return post_error(request, "That player has already joined a clan.")
            if clan_is_full(clan):
                return post_error(request, "This clan is full. The application is still pending.")
            ClanMember.objects.create(clan=clan, account_id=candidate, player_name=claimed_name(candidate) or "")
            application.delete()
            messages.success(request, "Application accepted.")
        else:
            application.state = ClanApplication.State.DECLINED
            application.save(update_fields=["state"])
            messages.success(request, "Application declined.")
    return redirect("vigil_clans:detail", clan_id=clan_id)


@never_cache
@require_POST
@login_required
def manage_member(request, clan_id, member_id):
    if not management_writes_enabled():
        raise Http404
    if not verified(request):
        return redirect("account_email_verification_sent")
    clan = get_object_or_404(Clan, pk=clan_id, owner=request.user)
    target = get_object_or_404(ClanMember.objects.exclude(account_id=request.user.pk), pk=member_id, clan=clan)
    actions = request.POST.getlist("action")
    if len(actions) != 1 or actions[0] not in ("officer", "general", "kick", "ban"):
        return post_error(request, "Choose a clan member action.")
    action = actions[0]
    if action in ("kick", "ban") and request.POST.getlist("confirm") != ["yes"]:
        return post_error(request, "Confirm removal before kicking or banning a member.")
    with transaction.atomic():
        # Match application and inactivity-removal lock order: target account, then clan.
        get_object_or_404(get_user_model().objects.select_for_update(), pk=target.account_id)
        clan = get_object_or_404(Clan.objects.select_for_update(), pk=clan_id, owner=request.user)
        target = get_object_or_404(
            ClanMember.objects.exclude(account_id=clan.owner_id), pk=member_id, clan=clan,
            account_id=target.account_id,
        )
        if action in ("officer", "general"):
            if ROLE_ORDER[action] <= ROLE_ORDER[target.role]:
                messages.info(request, "That member already holds this rank or a higher one.")
            else:
                target.role = action
                target.save(update_fields=["role"])
                messages.success(request, f"Member promoted to {target.get_role_display()}.")
        else:
            if action == "ban":
                ClanBan.objects.update_or_create(
                    clan=clan, account_id=target.account_id,
                    defaults={"expires_at": timezone.now() + CLAN_BAN_DURATION},
                )
            ClanApplication.objects.filter(clan=clan, account_id=target.account_id).delete()
            target.delete()
            messages.success(request, "Member removed and banned for 7 days." if action == "ban" else "Member removed from the clan.")
    return redirect("vigil_clans:detail", clan_id=clan_id)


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


@never_cache
@require_POST
@login_required
def configure(request, clan_id):
    if not verified(request):
        return redirect("account_email_verification_sent")
    with transaction.atomic():
        clan = get_object_or_404(Clan.objects.select_for_update(), pk=clan_id, owner=request.user)
        modes = request.POST.getlist("recruitment")
        if len(modes) != 1 or modes[0] not in Clan.Recruitment.values:
            return post_error(request, "Choose a recruitment policy.")
        minimum = None
        if modes[0] == Clan.Recruitment.FIGHTING:
            values = request.POST.getlist("minimum_fighting")
            if len(values) != 1 or re.fullmatch(r"[1-9][0-9]{0,9}", values[0]) is None:
                return post_error(request, "Enter a whole Fighting level of at least 1.")
            minimum = int(values[0])
            if minimum > MAX_FIGHTING_REQUIREMENT:
                return post_error(request, "That Fighting level is too high.")
        clan.recruitment = modes[0]
        clan.minimum_fighting = minimum
        clan.auto_remove_inactive = request.POST.get("auto_remove_inactive") == "1"
        clan.save(update_fields=["recruitment", "minimum_fighting", "auto_remove_inactive"])
    messages.success(request, "Clan settings saved.")
    return redirect("vigil_clans:detail", clan_id=clan_id)


@never_cache
@require_POST
@login_required
def presence(request):
    if not verified(request):
        return HttpResponse(status=403)
    now = timezone.now()
    # Coalesce writes from multiple tabs. Do not write to the save or expose presence publicly.
    minimum = now - timedelta(minutes=4)
    qs = ClanMember.objects.filter(account=request.user, last_seen_at__lt=minimum)
    if qs.exists():
        with transaction.atomic():
            account_lock(request.user.pk)
            qs.update(last_seen_at=now)
    return HttpResponse(status=204)
