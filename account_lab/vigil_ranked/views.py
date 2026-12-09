import secrets
from datetime import UTC

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.http import Http404, HttpResponseForbidden
from django.shortcuts import redirect, render
from django.utils.timezone import now
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from vigil_lab.views import verified

from . import service
from .models import Entry, Match


def kind(mode):
    if mode not in service.LIMITS:
        raise Http404
    return mode


@never_cache
@require_GET
@login_required
def board(request, mode):
    mode = kind(mode)
    if not verified(request):
        return redirect("account_email_verification_sent")
    rows = Entry.objects.filter(ladder_id=mode).select_related("clan","account__vigil_public_name").order_by("rank")
    can_enroll = True
    if mode == "solo":
        own = rows.filter(account=request.user).first()
    else:
        try:
            clan = service.owned_clan(request.user)
            own = rows.filter(clan=clan).first()
        except service.Forbidden:
            own, can_enroll = None, False
    page = Paginator(rows, 24).get_page(request.GET.get("page"))
    for entry in page:
        entry.display_name = (entry.clan.name if entry.clan_id else
                              getattr(getattr(entry.account, "vigil_public_name", None), "display_name", None)
                              or "Unavailable")
        entry.request_key = secrets.token_urlsafe(18)
    last = Match.objects.filter(attacker=own).order_by("-pk").first() if own else None
    return render(request,"vigil_ranked/board.html",{"mode":mode,"rows":page,"can_enroll":can_enroll,
                 "own":own,"last":last,"remaining":service.remaining(own,now().astimezone(UTC).date()) if own else 0})


@never_cache
@require_POST
@login_required
def enroll(request, mode):
    kind(mode)
    if not verified(request):
        return redirect("account_email_verification_sent")
    classes = request.POST.getlist("classes")
    if len(classes)==1 and "," in classes[0]:
        classes = [s.strip() for s in classes[0].split(",")]
    try:
        service.enroll(request.user,mode,classes)
    except service.Forbidden as exc:
        return HttpResponseForbidden(str(exc))
    except service.Rejection as exc:
        messages.error(request,str(exc))
    return redirect("vigil_ranked:board",mode=mode)


@never_cache
@require_POST
@login_required
def challenge(request, mode, target):
    kind(mode)
    if not verified(request):
        return redirect("account_email_verification_sent")
    keys = request.POST.getlist("request_key")
    if len(keys) != 1:
        return HttpResponseForbidden()
    try:
        service.challenge(request.user,mode,target,keys[0])
    except service.Forbidden as exc:
        return HttpResponseForbidden(str(exc))
    except service.Missing as exc:
        raise Http404 from exc
    except service.Rejection as exc:
        messages.error(request,str(exc))
    return redirect("vigil_ranked:board",mode=mode)
