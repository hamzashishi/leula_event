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
- Card designer (event page, tab "Card design"): a real drag-and-drop editor. Front and back sides, six ready-made designs (wedding, birthday, graduation, corporate, engagement, traditional), move/resize/rotate any item, text styling with 19 fonts, pictures from your own library, shapes, vector decorations, backgrounds and patterns, layers, undo/redo, saved designs you can reopen, your own reusable templates, PNG and print PDF export, and a ZIP with one card per guest. Every card has its own QR code and invitation number.
- Light and dark mode, mobile friendly layout.

## Not built yet (needs backend phases)
PDF export and bulk download of all cards, WhatsApp/SMS/email campaigns, reports, gate check-in screens (mobile app).

## Security note
Tokens are kept in localStorage for simplicity. Before launch consider httpOnly cookies and a strict Content-Security-Policy.
