#!/usr/bin/env bash
# Render runs this on every deploy.
set -o errexit
pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate
# Adds the 84 flats the first time only, and makes sure the committee number can log in.
python manage.py setup_building --once --committee-phone "$COMMITTEE_PHONE"
