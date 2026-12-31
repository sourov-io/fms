import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.test import Client
from django.utils import timezone

from building.models import Building, Flat, User
from building.services import add_months, month_start


class Command(BaseCommand):
    help = "Save the sample data as one file for the website's no-server preview."

    def handle(self, **options):
        if not settings.DEBUG or Building.get().name != "Sample building":
            raise CommandError("This only runs on the sample data, so real records never end up in the preview.")
        this_month = month_start(timezone.localdate())
        months = [f"?month={add_months(this_month, -i):%Y-%m}" for i in range(12)]
        out = {}
        for phone in ("+8801700000001", "+8801700000002"):
            user = User.objects.get(phone=phone)
            client = Client(headers={"host": "localhost"})
            client.force_login(user)
            paths = ["session", "pins", "flats"] + [f"{p}{m}" for p in ("overview", "expenses", "other-income", "slips") for m in ["", *months]]
            paths += [f"flats{m}" for m in months] + [f"flats/{f.number}" for f in Flat.objects.all()]
            answers = {p: client.get(f"/api/{p}") for p in paths}
            out[user.role] = {p: r.json() for p, r in answers.items() if r.status_code == 200}
        target = Path(settings.BASE_DIR) / "frontend" / "src" / "preview-data.json"
        target.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        self.stdout.write(f"Saved {target.stat().st_size // 1024} KB.")
