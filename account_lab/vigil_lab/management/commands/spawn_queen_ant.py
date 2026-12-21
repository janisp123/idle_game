from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from ...models import WorldBossSpawn
from ...world_boss import SLUG
from ...world_boss_combat import FIRST_MAX_HP


class Command(BaseCommand):
    help = "Start the first Queen Ant encounter exactly once. Does not reset its health."

    def handle(self, *args, **kwargs):
        if not getattr(settings, "VIGIL_WORLD_BOSS", False):
            raise CommandError("World Bosses are disabled.")
        _, created = WorldBossSpawn.objects.get_or_create(
            slug=SLUG, defaults={"max_hp": FIRST_MAX_HP, "remaining_hp": FIRST_MAX_HP})
        self.stdout.write("VIGIL_QUEEN_ANT_SPAWNED" if created else "VIGIL_QUEEN_ANT_ALREADY_SPAWNED")
