# Architecture

One Django REST backend serves the web app (platform owner, organisers) and the mobile app
(organisers, gate staff). Business rules live in `services.py` of each app, not in views.

| App | Responsibility |
|---|---|
| common | base model, pagination, errors, permissions, phone normalisation |
| accounts | User (4 roles), password login, SMS-code login (gate staff), JWT |
| organizations | customer organisations: pending / active / suspended |
| packages | the 4 packages, `EventPackage` (package assigned to one event), limit checks |
| events | events, gates, event-staff assignment, `visible_events()` access rule |
| staff | organiser creates / edits / disables / deletes staff |
| guests | guests, CSV/XLSX import with duplicate detection |
| invitations | unique number + secret token per guest, QR PNG, cancel |
| checkins | verify (QR or number), offline sync, attempts audit |
| audit | audit log of sensitive actions |
| messaging | SMS provider interface (WhatsApp/SMS campaigns: later phase) |
| card_templates, notifications, reports | folders reserved for later phases |

## Access rule
`events.selectors.visible_events(user)` is the single place that decides which events a user may
reach. Guests, invitations, gates, staff and check-ins all derive from it.

## Check-in safety
1. Staff must be assigned to the event; the event needs an active package.
2. `UPDATE invitation SET checked_in_at=now WHERE id=? AND status='active' AND checked_in_at IS NULL`
   inside a transaction. Only one concurrent request gets "1 row updated".
3. `CheckIn.invitation` is OneToOne, so the database refuses a second row.
4. Every attempt is stored in `CheckInAttempt`. Offline uploads carry a `client_id` so retries are safe.
