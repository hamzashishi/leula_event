# API (base `/api/v1/`, live docs at `/api/docs/`)

Auth: `POST auth/register/`, `auth/login/`, `auth/otp/request/`, `auth/otp/verify/`, `auth/token/refresh/`, `GET auth/me/`
Organisations (owner): `GET organizations/`, `POST organizations/{id}/activate|suspend/`
Packages (owner): `GET/PATCH packages/`
Events: `GET/POST events/`, `PUT events/{id}/package/` (owner only), `POST events/{id}/duplicate/`
Gates: `GET/POST gates/?event=`
Staff (organiser): `GET/POST staff/`, `PATCH/DELETE staff/{id}/`, `POST staff/{id}/disable|enable/`
Guests: `GET/POST guests/?event=&category=&search=`, `POST guests/import/` (csv/xlsx)
Invitations: `POST events/{id}/invitations/generate/`, `GET invitations/`, `POST invitations/{id}/cancel/`, `GET invitations/{id}/qr/`
Gate: `POST checkin/verify/`, `POST checkin/sync/`, `GET gate/events/`
Audit (owner): `GET audit-logs/`

Errors: `{"error": {"code": "...", "message": "..."}}`.
Check-in results: valid, already_checked_in, invalid, cancelled, wrong_event.
