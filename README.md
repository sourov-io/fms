# Building accounts

A website for a building's service charges, expenses and monthly slips. Django keeps the data, React shows it.

- **Committee:** collections, unpaid flats, payments (bank or cash), expenses, other income, printed slips, settings.
- **Flat owners:** their own dues, payments and slip, the building's expenses, and items they pin.

## Run it on your computer

You need Python 3.12 or newer, and Node 22.22 or newer to build the website.

    python3 -m venv .venv
    source .venv/bin/activate          # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    export DEBUG=1                     # Windows: set DEBUG=1
    python manage.py migrate
    python manage.py seed_demo         # sample data, optional
    (cd frontend && npm install && npm run build)
    python manage.py runserver

Open http://localhost:8000. With the sample data, log in as the committee with `01700000001`, or as the owner of flat 7B with `01700000002`. In test mode the login code shows on the page and no SMS is sent.

To change the website: `cd frontend && npm install && npm run dev`, then open the address it prints. `vite.config.js` expects Django on port 8010, so start it with `python manage.py runserver 8010`. Finish with `npm run build`.

## Start with your real building

    python manage.py migrate
    python manage.py setup_building --floors 14 --units 6 --charge 4500 --committee-phone 01XXXXXXXXX

Then log in, open Settings to add the building's name and bank details, and open each flat to add the owner's name and number.

Run `python manage.py make_slips` every day from cron. It makes the month's slips once and skips flats that already have one. The committee can also press the button on the Slips page.

## Put it online with Vercel, Render and Neon

Vercel shows the website, Render runs Django, and Neon keeps the data. People only open the Vercel address. It passes `/api` to Render, so login cookies work on one address.

1. **GitHub:** push this folder to your repository. `render.yaml` must be at the top of the repository.
2. **Neon:** create a project in Singapore and copy its connection string. Don't use Render's free database, because Render deletes it after 30 days.
3. **Vercel:** import the repository, set **Root Directory** to `frontend`, and deploy. Copy the address it gives you.
4. **Render:** New > Blueprint, choose the repository, and fill in:

| Name | Value |
|---|---|
| `DATABASE_URL` | The Neon connection string |
| `COMMITTEE_PHONE` | The first committee member's mobile number |
| `FRONTEND_URL` | The Vercel address, such as `https://fms.vercel.app` |

5. If Render's address is not `https://fms-building-api.onrender.com`, change it in `frontend/vercel.json` and push again.

**Login codes:** until an SMS company is connected, each code appears only in the server's Logs page on Render. To connect one, add it in `building/sms.py` and change `SMS_BACKEND`. Never set `DEBUG=1` online, because it shows codes to everyone.

**Your own domain:** add it in Vercel, then change `FRONTEND_URL` on Render to match.

## Tests

    DEBUG=1 python manage.py test

React Bits components are in `frontend/src/reactbits`, with their licence.
