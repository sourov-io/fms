from string import ascii_uppercase

from django.core.management.base import BaseCommand, CommandError

from building.models import Building, Flat, User
from building.phones import normalize_phone


class Command(BaseCommand):
    help = "Create the flats, and optionally the first committee member. Existing flats are kept."

    def add_arguments(self, parser):
        parser.add_argument("--floors", type=int, default=14, help="Floors that have flats")
        parser.add_argument("--units", type=int, default=6, help="Flats on each floor")
        parser.add_argument("--charge", type=int, default=4500, help="Monthly service charge in taka")
        parser.add_argument("--committee-phone", help="A phone number that can log in as the committee")
        parser.add_argument("--committee-name", default="")
        parser.add_argument("--once", action="store_true", help="Leave the flats alone if there are any already")

    def handle(self, **o):
        Building.get()
        made = 0
        floors = 0 if o["once"] and Flat.objects.exists() else o["floors"]
        for floor in range(1, floors + 1):
            for unit in ascii_uppercase[: o["units"]]:
                made += Flat.objects.get_or_create(
                    number=f"{floor}{unit}", defaults={"floor": floor, "unit": unit, "monthly_charge": o["charge"]}
                )[1]
        self.stdout.write(f"{made} flats added, {Flat.objects.count()} in total.")
        if o["committee_phone"]:
            phone = normalize_phone(o["committee_phone"])
            if not phone:
                raise CommandError("That is not a Bangladeshi mobile number.")
            User.objects.update_or_create(
                phone=phone, defaults={"role": User.COMMITTEE, "is_active": True} | ({"name": o["committee_name"]} if o["committee_name"] else {})
            )
            self.stdout.write(f"{phone} can log in as the committee.")
