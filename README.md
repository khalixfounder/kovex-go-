# KoveX Go

## Run the mobile app

```sh
cd mobile
npm install
npm run web
```

For a physical phone, set `EXPO_PUBLIC_API_URL` in `mobile/.env` to the computer's
LAN address, for example `http://192.168.1.20:3001`, then restart Expo.
The web build also supports the login and freight-order flow on desktop browsers.
Web profiles and orders are currently stored in that browser; SMS verification is
still demo-only (`123456`), so cross-device accounts require a production backend.
Cargo-owner, driver, carrier, and broker workspaces are separated in the app.
Profile photos, company fleets, broker shortlists, and driver expense reports are
device-local and do not sync across users or devices. Sensitive identity documents
are not stored until authenticated, private document storage is configured.

## Configure maps

Web maps use Leaflet and OpenStreetMap tiles, so they do not need a Google API key.
The map downloads Leaflet from its pinned CDN version and requests map tiles from
OpenStreetMap; an internet connection is required. The public OSM tile service is
for development and light use. Use a commercial OSM tile provider or self-host
tiles for production.

Road distance and driving-time estimates use the public OSRM demo routing
service. Estimates add a 20% truck-time allowance and assume 8 driving hours
per day; they do not include traffic, border delays, or rest stops. Use a
commercial routing provider or a self-hosted OSRM instance before production.

For native builds, copy `mobile/.env.example` to `mobile/.env` and set restricted
Google Maps keys:

- `GOOGLE_MAPS_ANDROID_API_KEY` for Android Maps SDK.
- `GOOGLE_MAPS_IOS_API_KEY` for iOS Maps SDK.

Enable the relevant Maps API and billing in Google Cloud, and restrict each key
to its platform and required API before shipping. iOS uses the native Apple map
provider; Android requires its Maps SDK key.

## Run the AI service

```sh
cd backend
npm install
cp .env.example .env
```

Set `OPENAI_API_KEY` and the real customer-support phone number in `backend/.env`,
then start the service:

```sh
npm start
```

The AI service keeps the provider key on the server. It supports text and image
questions and flags uncertain or account-specific requests for human support.
Recorded voice notes appear as playable messages in the current chat session;
they are not transcribed, uploaded, or persisted. Do not commit `backend/.env`.
