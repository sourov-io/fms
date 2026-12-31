import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"


def env_bool(name, default):
    return os.environ.get(name, str(default)).lower() in ("1", "true", "yes")


def env_list(name):
    return [x.strip() for x in os.environ.get(name, "").split(",") if x.strip()]


# Production is the default. DEBUG=1 is set only for local use.
DEBUG = env_bool("DEBUG", False)
SECRET_KEY = os.environ.get("SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("Set SECRET_KEY, or DEBUG=1 when running on your own computer.")
    SECRET_KEY = "local-development-only"

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS") or (["localhost", "127.0.0.1"] if DEBUG else [])
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS") or (
    ["http://localhost:5174", "http://127.0.0.1:5174"] if DEBUG else []
)

# Render sets RENDER and RENDER_EXTERNAL_HOSTNAME by itself.
ON_RENDER = "RENDER" in os.environ
if os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(os.environ["RENDER_EXTERNAL_HOSTNAME"])
# The address people open, when the website is hosted apart from this server (on Vercel).
FRONTEND_URL = os.environ.get("FRONTEND_URL", "").strip().rstrip("/")
if FRONTEND_URL:
    if not FRONTEND_URL.startswith(("https://", "http://localhost")):
        raise ImproperlyConfigured("FRONTEND_URL must start with https://")
    CSRF_TRUSTED_ORIGINS.append(FRONTEND_URL)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "whitenoise.runserver_nostatic",
    "django.contrib.staticfiles",
    "building",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]
WSGI_APPLICATION = "config.wsgi.application"

if ON_RENDER and not os.environ.get("DATABASE_URL"):
    # Render deletes files on every restart, so a SQLite file there would lose every payment.
    raise ImproperlyConfigured("Set DATABASE_URL to a PostgreSQL address. A file on Render would be deleted.")
DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=60,
        conn_health_checks=True,
        # Needed when the address goes through a connection pooler, as Neon's does.
        disable_server_side_cursors=True,
    )
}
if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
    # Take the write lock at the start, so two payments saved at once can't both count.
    DATABASES["default"]["OPTIONS"] = {"transaction_mode": "IMMEDIATE", "timeout": 20}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "building.User"

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Dhaka"
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# The built website (JS, CSS, fonts) is served from the site root.
if FRONTEND_DIST.exists():
    WHITENOISE_ROOT = FRONTEND_DIST


def WHITENOISE_IMMUTABLE_FILE_TEST(path, url):
    """The build puts a content hash in these names, so browsers can keep them."""
    return url.startswith("/assets/")


SESSION_COOKIE_AGE = 60 * 60 * 24 * 30
SESSION_COOKIE_HTTPONLY = True
if not DEBUG:
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https") if env_bool("BEHIND_PROXY", ON_RENDER) else None
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30

# --- Login codes ---
OTP_LIFETIME_SECONDS = 300
OTP_RESEND_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
OTP_MAX_PER_HOUR = 5
# Dotted path to a class with send(phone, text). See building/sms.py.
SMS_BACKEND = os.environ.get("SMS_BACKEND", "building.sms.ConsoleSMS" if DEBUG else "")
# Shows the code on the login page. Only ever possible on a development machine.
OTP_SHOW_CODE = DEBUG and env_bool("OTP_SHOW_CODE", True)
