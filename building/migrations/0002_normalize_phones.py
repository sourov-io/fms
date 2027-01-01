from django.db import migrations

from building.phones import normalize_phone


def normalize(apps, schema_editor):
    """Accounts made with createsuperuser kept the number as typed, so login never found them."""
    User = apps.get_model("building", "User")
    for user in User.objects.all():
        phone = normalize_phone(user.phone)
        # If that number already has an account, leave both for a person to sort out.
        if phone and phone != user.phone and not User.objects.filter(phone=phone).exists():
            user.phone = phone
            user.save(update_fields=["phone"])


class Migration(migrations.Migration):
    dependencies = [("building", "0001_initial")]
    operations = [migrations.RunPython(normalize, migrations.RunPython.noop)]
