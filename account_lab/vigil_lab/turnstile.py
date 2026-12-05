"""Check signup tokens before account creation or verification mail."""
import json
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from allauth.account.forms import SignupForm
from django.conf import settings
from django.core.exceptions import ValidationError

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
ACTION = "signup"


def verify_token(token):
    if not isinstance(token, str) or not 1 <= len(token) <= 2048:
        return False
    data = urlencode({"secret": settings.VIGIL_TURNSTILE_SECRET, "response": token}).encode("ascii")
    request = Request(VERIFY_URL, data=data, method="POST",
                      headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urlopen(request, timeout=3) as response:
            payload = response.read(8193)
        if len(payload) > 8192:
            return False
        result = json.loads(payload)
    except (OSError, ValueError):
        return False
    return (isinstance(result, dict)
            and result.get("success") is True
            and result.get("action") == ACTION
            and result.get("hostname") == settings.VIGIL_TURNSTILE_HOSTNAME)


class ProtectedSignupForm(SignupForm):
    @property
    def turnstile_site_key(self):
        return settings.VIGIL_TURNSTILE_SITE_KEY

    def clean(self):
        cleaned = super().clean()
        if not self.errors and not verify_token(self.data.get("cf-turnstile-response")):
            raise ValidationError("The bot check did not pass. Complete the check and try again.",
                                  code="bot_check_required")
        return cleaned
