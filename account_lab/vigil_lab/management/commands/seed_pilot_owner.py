"""One explicitly synthetic owner account. Password arrives on stdin, never argv."""
import sys

from allauth.account.models import EmailAddress
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


class Command(BaseCommand):
    def handle(self, *args, **options):
        if settings.ROOT_URLCONF != "vigil_lab.pilot_urls":
            raise CommandError("Only the owner pilot supports this command.")
        password = sys.stdin.readline(257).rstrip("\r\n")
        if not 16 <= len(password) <= 128:
            raise CommandError("Supply a fresh synthetic password of 16 to 128 characters.")
        identity = "owner-pilot@example.test"
        model = get_user_model()
        player = model(username=identity, email=identity)
        try:
            validate_password(password, player)
        except ValidationError:
            raise CommandError("Choose a stronger synthetic password.") from None
        with transaction.atomic():
            if model.objects.exists():
                raise CommandError("This database already has an account; nothing was changed.")
            player.set_password(password)
            player.save()
            EmailAddress.objects.create(user=player, email=identity, primary=True, verified=True)
        self.stdout.write("One synthetic owner account is ready.")
