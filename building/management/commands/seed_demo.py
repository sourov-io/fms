import datetime as dt

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from building.models import Building, Expense, Flat, OtherIncome, Payment, Pin, Slip, User
from building.services import add_months, make_slips, month_start

UNPAID = {"14C", "13E", "12A", "11F", "10B", "9D", "8A", "7B", "6E", "5C", "3F", "2D", "1B"}
# Oldest month first. The last value is last month.
ELECTRICITY = [70900, 63200, 59800, 64100, 69700, 73800, 74200, 76900, 72500, 66100, 61800, 68400]
WASA = [41200, 40800, 41900, 42600, 43100, 42900, 43400, 43000, 42700, 42100, 41800, 42300]
DIESEL = [16200, 14800, 18900, 24600, 31200, 28700, 26900, 29400, 25800, 19700, 17500, 21500]
JOBS = [
    [("Gate repair", 12500)], [("Lift servicing", 18000)], [("Roof tank cleaning", 9500)],
    [("Stairwell paint", 26000)], [("Lift servicing", 18000)], [("Drain cleaning", 7800)],
    [("CCTV repair", 11200)], [("Lift servicing", 18000), ("Pipe repair", 6400)], [("Pest control", 8000)],
    [("Fire extinguishers", 21500)], [("Lift servicing", 18000)],
    [("Lift servicing", 18000), ("Water pump repair", 9800), ("Generator filters", 5800), ("Stairwell lights", 4200)],
]


class Command(BaseCommand):
    help = "Fill an empty local database with sample data."

    @transaction.atomic
    def handle(self, **options):
        if not settings.DEBUG:
            raise CommandError("Sample data is only for a development machine (DEBUG=1).")
        if Slip.objects.exists():
            raise CommandError("There is already data here. Delete db.sqlite3 to start again.")
        call_command("setup_building", committee_phone="01700000001", committee_name="Committee", stdout=self.stdout)
        Building.objects.update(name="Sample building")
        flats = {f.number: f for f in Flat.objects.all()}
        owner = User.objects.create_user("+8801700000002", role=User.OWNER, flat=flats["7B"], name="Owner of 7B")
        Flat.objects.filter(number="7B").update(owner_name=owner.name)
        committee = User.objects.get(phone="+8801700000001")
        Pin.objects.bulk_create(
            [Pin(user=committee, key=k, position=i) for i, k in enumerate(["unpaid", "electricity", "maintenance", "balance"])]
            + [Pin(user=owner, key=k, position=i) for i, k in enumerate(["my-dues", "electricity", "maintenance", "balance"])]
        )

        today = timezone.localdate()
        this_month = month_start(today)
        for i in range(12):
            month, last = add_months(this_month, i - 12), i == 11
            make_slips(month)
            payments = []
            for n, slip in enumerate(Slip.objects.filter(month=month).select_related("flat")):
                if last and slip.flat.number in UNPAID:
                    continue
                cash = slip.flat.number == "7B" and month.month in (3, 7, 8) or slip.flat.number != "7B" and n % 14 in (0, 3, 6, 8, 11)
                payments.append(
                    Payment(slip=slip, amount=slip.amount, method="cash" if cash else "bank", received_on=month + dt.timedelta(days=(n * 5) % 27 + 1), recorded_by=committee)
                )
            Payment.objects.bulk_create(payments)
            rows = [
                ("electricity", "Electricity bill", ELECTRICITY[i], 20), ("wasa", "WASA bill", WASA[i], 18),
                ("salaries", "Guards", 60000, 28), ("salaries", "Cleaners", 36000, 28), ("diesel", "Generator fuel", DIESEL[i], 12),
            ] + [("maintenance", title, amount, 8 + k * 4) for k, (title, amount) in enumerate(JOBS[i])]
            Expense.objects.bulk_create(
                [Expense(category=c, title=t, amount=a, date=month.replace(day=d), recorded_by=committee) for c, t, a, d in rows]
            )
            if i % 3 == 2:
                OtherIncome.objects.create(title="Community hall rent", amount=18000, date=month.replace(day=16), recorded_by=committee)
        make_slips(this_month)
        self.stdout.write("Sample data added. Log in as committee with 01700000001, or as the owner of 7B with 01700000002.")
