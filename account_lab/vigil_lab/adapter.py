from allauth.account.adapter import DefaultAccountAdapter
from django.core.exceptions import ValidationError


class SyntheticAccountAdapter(DefaultAccountAdapter):
    def clean_email(self, email):
        email = super().clean_email(email)
        if email.rsplit("@", 1)[-1].lower() != "example.test":
            raise ValidationError("This lab accepts synthetic example.test addresses only.")
        return email


class ClosedPilotAdapter(SyntheticAccountAdapter):
    def is_open_for_signup(self, request):
        return False
