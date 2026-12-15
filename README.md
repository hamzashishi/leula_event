# Leula Event

Digital invitation and event management platform. Platform owner assigns one of four
packages to each event. Guests get a personal invitation with a unique QR code and
invitation number. Gate staff verify guests at the entrance.

```
backend/         Django REST API (this phase is built)
web/             Platform owner and organiser web app (React)  - next phase
mobile/          Organiser and gate staff app (Expo)           - later phase
documentation/   Architecture, database, API, deployment
```

## Run the backend on your computer

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements/dev.txt                   # needs MySQL client libs only if you use MySQL
export DJANGO_DEBUG=true                              # Windows: set DJANGO_DEBUG=true

# FIRST TIME ONLY: create and commit the migration files
python manage.py makemigrations accounts organizations packages events guests invitations checkins audit
python manage.py migrate
python manage.py seed_packages
python manage.py createsuperuser                      # phone number + password = platform owner
python manage.py runserver
```

- API docs (Swagger): http://localhost:8000/api/docs/
- Run the tests: `python manage.py test`
- MySQL (production-like): set `DB_ENGINE=mysql` and the `DB_*` variables from `.env.example`.
  The simultaneous check-in test only runs on MySQL.

## With Docker (MySQL + Redis + API + worker)

```bash
cp .env.example .env     # edit the secrets
docker compose up --build
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py seed_packages
docker compose exec backend python manage.py createsuperuser
```

## Business rules built in
- Platform owner is the only one who assigns a package, per event, with a valid-until date.
- No payment module and no RSVP.
- Package limits (guests, invitations, staff) are checked on the server.
- Organisations are isolated; staff only reach events they are assigned to.
- One check-in per invitation, enforced by an atomic database update plus a unique constraint.
