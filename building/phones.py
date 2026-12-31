import re


def normalize_phone(value):
    """Return a Bangladeshi mobile number as +8801XXXXXXXXX, or None."""
    bangla = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
    digits = re.sub(r"[\s\-().+]", "", str(value or "").translate(bangla))
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("880"):
        digits = digits[3:]
    digits = digits.removeprefix("0")
    return f"+880{digits}" if re.fullmatch(r"1[3-9][0-9]{8}", digits) else None
