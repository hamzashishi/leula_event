# Leula Event: web app (platform owner + organisers)

React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod.

## Run it
1. Start the backend first (`backend/`, `python manage.py runserver`).
2. In this folder:
```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run dev                 # opens http://localhost:5173
npm run build               # type-check + production build
```
`VITE_API_URL` must point to the API (default `http://localhost:8000/api/v1`). The backend allows
`http://localhost:5173` through `CORS_ALLOWED_ORIGINS`.

## What is built
- Sign in, create account. Role-based routes: platform owner (`/admin`), organiser and event manager (`/app`).
- Platform owner: overview, approve or suspend customers, edit the four packages, assign a package to an event, audit logs.
- Organiser: dashboard, events (create, duplicate, status, delete), guests (add, search, import CSV/XLSX, delete),
  invitations (generate, QR code, copy link, cancel), staff and gates (add, edit, disable, delete).
- Card designer (event page, tab "Card design"): wedding card in a burgundy-and-gold style with 5 colour themes, 4 font choices, picture upload (circle photo, side panel, top decoration), every text editable, live preview as any guest, PNG/JPG download. Every card has its own QR code and invitation number in a clear bottom strip.
- Light and dark mode, mobile friendly layout.

## Not built yet (needs backend phases)
PDF export and bulk download of all cards, WhatsApp/SMS/email campaigns, reports, gate check-in screens (mobile app).

## Security note
Tokens are kept in localStorage for simplicity. Before launch consider httpOnly cookies and a strict Content-Security-Policy.
