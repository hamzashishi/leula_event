# Leula Event: mobile app (gate staff)

Expo (React Native, TypeScript). Gate staff sign in with their phone number and an SMS code, choose their event,
and check guests in by scanning the QR code or typing the invitation number. Works without internet.

## Run it on your phone
1. Install **Node.js 20+** and the **Expo Go** app on your phone (Play Store / App Store).
2. Backend: make it reachable from your phone. In `backend\.env` add the line below with YOUR computer's address
   (run `ipconfig`, use "IPv4 Address"), and start the server with `python manage.py runserver 0.0.0.0:8000`:
   ```
   DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,192.168.1.50
   ```
3. In this folder:
   ```
   npm install
   npx expo install --fix      # aligns package versions with your Expo version
   copy .env.example .env      # then edit EXPO_PUBLIC_API_URL to your computer's address
   npx expo start
   ```
4. Scan the QR code shown in the terminal with Expo Go. Phone and computer must be on the same Wi-Fi.
5. The login SMS is printed in the **backend terminal** while the development SMS backend is used.

## How offline works
- When online, the phone downloads the event's guest list (QR codes are stored only as one-way hashes).
- Offline, scans are checked against that saved list. Results are **provisional**: they show "Pending sync".
- When the connection returns, scans are sent to the server. If the server has a different answer
  (another gate admitted the guest first), the guest appears in the "need your attention" list.
- A guest can never be counted twice by the server: it accepts each invitation once.

## Not included yet
Organiser screens on the phone (events, guests, card designer), push notifications, app-store build (EAS).
