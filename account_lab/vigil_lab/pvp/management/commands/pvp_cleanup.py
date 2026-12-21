from django.core.management.base import BaseCommand

from ...retention import cleanup_once


class Command(BaseCommand):
    help = "Clean one bounded batch of expired casual PvP state."

    def handle(self, *args, **options):
        counts = cleanup_once()
        self.stdout.write(" ".join(f"{key}={value}" for key, value in counts.items()))
