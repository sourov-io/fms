from django.core.management.base import BaseCommand
from django.utils import timezone

from building.services import make_slips, month_start


class Command(BaseCommand):
    help = "Make this month's slip for every flat. Safe to run every day."

    def handle(self, **options):
        month = month_start(timezone.localdate())
        self.stdout.write(f"{make_slips(month)} slips made for {month:%B %Y}.")
