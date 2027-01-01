import datetime as dt
import json
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from .models import Building, Expense, Flat, LoginCode, Payment, Slip, User
from .phones import normalize_phone
from .services import add_months, make_slips, month_overview, month_start

COMMITTEE, OWNER = "+8801700000001", "+8801700000002"


@override_settings(OTP_SHOW_CODE=True, SMS_BACKEND="building.sms.ConsoleSMS")
class Base(TestCase):
    def setUp(self):
        self.a = Flat.objects.create(number="1A", floor=1, unit="A", monthly_charge=4500)
        self.b = Flat.objects.create(number="1B", floor=1, unit="B", monthly_charge=6000)
        self.committee = User.objects.create_user(COMMITTEE, role=User.COMMITTEE)
        self.owner = User.objects.create_user(OWNER, role=User.OWNER, flat=self.a)
        self.today = timezone.localdate()
        self.month = month_start(self.today)
        self.last = add_months(self.month, -1)
        make_slips(self.last)
        make_slips(self.month)
        patcher = patch("building.sms.print", create=True)
        patcher.start()
        self.addCleanup(patcher.stop)

    def call(self, method, path, data=None):
        r = getattr(self.client, method)(f"/api/{path}", json.dumps(data or {}), content_type="application/json")
        return r.status_code, r.json()

    def get(self, path):
        r = self.client.get(f"/api/{path}")
        return r.status_code, r.json()

    def pay(self, **over):
        data = {"flat": "1A", "amount": 4500, "method": "bank", "received_on": self.today.isoformat()} | over
        return self.call("post", "payments", data)


class LoginTests(Base):
    def test_phone_formats(self):
        for raw in ("01700000001", "+880 1700-000001", "8801700000001", "1700000001", "০১৭০০০০০০০১"):
            self.assertEqual(normalize_phone(raw), COMMITTEE)
        for raw in ("", None, "0170000000", "01200000001", "hello", "017000000012"):
            self.assertIsNone(normalize_phone(raw))

    def test_login_and_code_is_single_use(self):
        code = self.call("post", "auth/request-code", {"phone": "01700000002"})[1]["test_code"]
        status, body = self.call("post", "auth/verify", {"phone": OWNER, "code": code})
        self.assertEqual((status, body["user"]["flat"]), (200, "1A"))
        self.assertEqual(self.get("session")[1]["user"]["role"], "owner")
        self.call("post", "auth/logout")
        self.assertIsNone(self.get("session")[1]["user"])
        self.assertEqual(self.call("post", "auth/verify", {"phone": OWNER, "code": code})[0], 400)

    def test_admin_account_can_use_both_logins(self):
        User.objects.create_superuser("01700000003", "a-password")
        self.assertTrue(User.objects.filter(phone="+8801700000003").exists())
        self.assertTrue(self.client.login(username="01700000003", password="a-password"))
        self.client.logout()
        code = self.call("post", "auth/request-code", {"phone": "01700000003"})[1]["test_code"]
        status, body = self.call("post", "auth/verify", {"phone": "01700000003", "code": code})
        self.assertEqual((status, body["user"]["role"]), (200, "committee"))

    def test_wrong_tries_lock_the_code(self):
        code = self.call("post", "auth/request-code", {"phone": OWNER})[1]["test_code"]
        wrong = "000000" if code != "000000" else "111111"
        for _ in range(5):
            self.assertEqual(self.call("post", "auth/verify", {"phone": OWNER, "code": wrong})[0], 400)
        self.assertEqual(self.call("post", "auth/verify", {"phone": OWNER, "code": code})[0], 400)

    def test_expired_code(self):
        code = self.call("post", "auth/request-code", {"phone": OWNER})[1]["test_code"]
        LoginCode.objects.update(created_at=timezone.now() - dt.timedelta(minutes=6))
        self.assertEqual(self.call("post", "auth/verify", {"phone": OWNER, "code": code})[0], 400)

    def test_resend_wait_and_hourly_limit(self):
        self.call("post", "auth/request-code", {"phone": OWNER})
        self.assertEqual(self.call("post", "auth/request-code", {"phone": OWNER})[0], 429)
        LoginCode.objects.all().delete()
        for _ in range(5):
            self.assertEqual(self.call("post", "auth/request-code", {"phone": OWNER})[0], 200)
            LoginCode.objects.update(created_at=timezone.now() - dt.timedelta(minutes=2))
        self.assertEqual(self.call("post", "auth/request-code", {"phone": OWNER})[0], 429)

    @override_settings(OTP_SHOW_CODE=False)
    def test_unknown_number_gets_the_same_answer(self):
        known = self.call("post", "auth/request-code", {"phone": OWNER})
        with patch("building.otp.send_sms") as send:
            unknown = self.call("post", "auth/request-code", {"phone": "01799999999"})
            send.assert_not_called()
        self.assertEqual(known[0], unknown[0])
        self.assertEqual(set(known[1]), set(unknown[1]))

    @override_settings(SMS_BACKEND="")
    def test_failed_sms_is_reported(self):
        self.assertEqual(self.call("post", "auth/request-code", {"phone": OWNER})[0], 400)
        self.assertEqual(LoginCode.objects.count(), 0)

    def test_csrf_is_enforced(self):
        client = self.client_class(enforce_csrf_checks=True)
        r = client.post("/api/auth/request-code", "{}", content_type="application/json")
        self.assertEqual(r.status_code, 403)


class SetupTests(Base):
    def test_repeating_setup_keeps_flats_and_names(self):
        self.committee.name = "Rahim"
        self.committee.save()
        call_command("setup_building", "--once", committee_phone=COMMITTEE, stdout=StringIO())
        self.committee.refresh_from_db()
        self.assertEqual((Flat.objects.count(), self.committee.name), (2, "Rahim"))

    def test_answers_are_never_cached(self):
        self.assertIn("no-store", self.client.get("/api/session")["Cache-Control"])


class AccessTests(Base):
    def test_everything_needs_login(self):
        for path in ("overview", "flats", "flats/1A", "expenses", "other-income", "slips", "pins"):
            self.assertEqual(self.get(path)[0], 401, path)

    def test_owner_limits(self):
        self.client.force_login(self.owner)
        self.assertEqual(self.get("flats/1A")[0], 200)
        self.assertEqual(self.get("flats/1B")[0], 403)
        self.assertEqual(self.get("flats")[0], 403)
        self.assertNotIn("recent", self.get("overview")[1])
        self.assertEqual([s["flat"] for s in self.get("slips")[1]["slips"]], ["1A"])
        self.assertEqual(self.pay()[0], 403)
        entry = {"title": "x", "amount": 1, "date": self.today.isoformat(), "category": "wasa"}
        self.assertEqual(self.call("post", "expenses", entry)[0], 403)
        self.assertEqual(self.call("post", "other-income", entry)[0], 403)
        self.assertEqual(self.call("post", "slips", {"month": f"{self.month:%Y-%m}"})[0], 403)
        self.assertEqual(self.call("patch", "flats/1A", {"monthly_charge": 1})[0], 403)
        self.assertEqual(self.call("patch", "building", {"name": "x"})[0], 403)
        self.assertEqual(self.call("put", "pins", {"pins": ["unpaid"]})[0], 400)

    def test_unpaid_list_can_be_opened_to_owners_without_private_details(self):
        Building.objects.update_or_create(pk=1, defaults={"owners_see_unpaid_flats": True})
        self.client.force_login(self.owner)
        status, body = self.get("flats")
        self.assertEqual(status, 200)
        self.assertFalse({"phone", "owner_name", "owed"} & set(body["flats"][0]))


class MoneyTests(Base):
    def setUp(self):
        super().setUp()
        self.client.force_login(self.committee)

    def test_payment_covers_oldest_month_first(self):
        self.assertEqual(self.pay(amount=6000)[0], 200)
        self.assertEqual(
            list(Payment.objects.order_by("id").values_list("slip__month", "amount")), [(self.last, 4500), (self.month, 1500)]
        )
        self.assertEqual(self.get("flats/1A")[1]["owed"], 3000)

    def test_cannot_pay_too_much_or_badly(self):
        self.assertEqual(self.pay(amount=9001)[0], 400)
        for bad in (0, -5, 1.5, True, "abc", None, "²"):
            self.assertEqual(self.pay(amount=bad)[0], 400, bad)
        self.assertEqual(self.pay(method="cheque")[0], 400)
        self.assertEqual(self.pay(received_on=(self.today + dt.timedelta(days=1)).isoformat())[0], 400)
        self.assertEqual(Payment.objects.count(), 0)

    def test_cancelled_payment_is_owed_again(self):
        pk = self.pay()[1]["payments"][0]["id"]
        self.assertEqual(self.call("delete", f"payments/{pk}")[0], 200)
        self.assertEqual(self.get("flats/1A")[1]["owed"], 9000)
        self.assertEqual(self.call("delete", f"payments/{pk}")[0], 400)
        self.assertEqual(Payment.objects.count(), 1)

    def test_slips_are_made_once_and_keep_their_amount(self):
        self.a.monthly_charge = 5000
        self.a.save()
        self.assertEqual(make_slips(self.month), 0)
        self.assertEqual(Slip.objects.get(flat=self.a, month=self.month).amount, 4500)
        slip = next(s for s in self.get(f"slips?month={self.month:%Y-%m}")[1]["slips"] if s["flat"] == "1A")
        self.assertEqual((slip["amount"], slip["previous"], slip["total"]), (4500, 4500, 9000))

    def test_overview_adds_up(self):
        self.pay(amount=9000, method="cash")
        self.call("post", "other-income", {"title": "Hall", "amount": 1000, "date": self.today.isoformat()})
        status, body = self.call(
            "post", "expenses", {"title": "Lift", "amount": 2500, "date": self.today.isoformat(), "category": "maintenance"}
        )
        self.assertEqual(status, 200)
        o = month_overview(self.month)
        self.assertEqual((o["income"], o["expenses"], o["balance"]), (10000, 2500, 7500))
        self.assertEqual((o["charged"], o["collected"], o["due_flats"], o["cash_flats"]), (10500, 4500, 1, 1))
        self.assertEqual(self.call("delete", f"expenses/{body['entry']['id']}")[0], 200)
        self.assertEqual(self.call("delete", f"expenses/{body['entry']['id']}")[0], 404)
        self.assertEqual(Expense.objects.count(), 0)

    def test_changing_owner_phone_moves_the_login(self):
        self.assertEqual(self.call("patch", "flats/1A", {"owner_name": "New", "phone": "01800000009"})[0], 200)
        self.owner.refresh_from_db()
        self.assertFalse(self.owner.is_active)
        self.assertEqual(User.objects.get(phone="+8801800000009").flat, self.a)
        self.assertEqual(self.call("patch", "flats/1B", {"phone": "01800000009"})[0], 400)
        self.assertEqual(self.call("patch", "flats/1B", {"phone": "01700000001"})[0], 400)

    def test_pins_keep_their_order(self):
        self.assertEqual(self.call("put", "pins", {"pins": ["wasa", "unpaid"]})[0], 200)
        self.assertEqual(self.get("pins")[1]["pins"], ["wasa", "unpaid"])
        self.assertEqual(self.call("put", "pins", {"pins": ["wasa", "wasa"]})[0], 400)
        self.assertEqual(self.get("pins")[1]["pins"], ["wasa", "unpaid"])
