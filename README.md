# Halal Travel Guide

Find halal food, prayer times, the Qibla and nearby mosques wherever you travel.
One codebase for **web**, **Android** and **iPhone**, built with Expo (React Native).

**Try the web version:** https://imihassan.github.io/halal-travel-guide/

## Features

- **Halal food map and list** near you or in any city you search, from OpenStreetMap.
  Filters: certified, Muslim-owned, fully halal, halal options, no alcohol, confirmed by users.
- **Halal source transparency.** Every place shows *who says it is halal*:
  - a certifier (HMC, HFA, IFANCA, JAKIM, MUIS…) with certificate number, expiry date and a photo of the certificate
  - the owner, with an uploaded certificate
  - travellers who confirmed it, with their name, the date and a note
  - or an unverified import from OpenStreetMap
  
  It also records *what* is halal: everything or some options, which meat (e.g. chicken only), and whether alcohol or pork is served.
- **Prayer times** calculated on the device (no internet needed), with the usual method picked automatically per country, Hanafi/standard Asr, today and tomorrow, and a countdown to the next prayer.
- **Qibla compass** using the phone's compass (and the bearing in degrees on computers).
- **Adhan reminders** as phone notifications.
- **Mosques and prayer rooms** with Jummah times.
- **Reviews, photos, saved places, add a missing place, confirm halal status.**
- **Accounts** with Apple, Google or email. Browsing works without an account.
- **Premium-ready:** accounts have a plan (`free` / `premium`) fed by a `subscriptions` table, so Stripe (web) and in-app purchases (mobile) can be added later.

## Running it

```bash
npm install
npm run web        # opens in the browser
npm run android    # Android emulator or phone
npm run ios        # iPhone simulator (Mac only)
```

Without Supabase settings the app runs in **demo mode**: everything works, and accounts and contributions are kept on the device. To use real accounts, follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

## Project layout

```
app/                 screens (Expo Router: each file is a screen)
  (tabs)/            Food, Prayer, Mosques, Account tabs
  place/[id].tsx     place page with halal sources, reviews, photos
  contribute.tsx     confirm / review / certificate / Jummah / photo forms
  add-place.tsx      add a missing place
  sign-in.tsx
components/          shared UI (map, lists, forms)
lib/                 data and logic
  osm.ts             OpenStreetMap (Overpass) and city search
  prayer.ts          prayer times and Qibla (adhan library)
  halal.ts           trust levels: certified / owner / community / unverified
  backend/           Supabase backend and the on-device demo backend
supabase/schema.sql  database tables, security rules and storage
docs/                setup and store release guides
```

## Releasing

- Web: every push to `main` builds and publishes to GitHub Pages and Cloudflare Pages (`.github/workflows/deploy-web.yml`, setup in [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md)).
- Android and iPhone: see [docs/STORE_RELEASE.md](docs/STORE_RELEASE.md).

## Data and credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the ODbL.
Prayer time calculations by the [adhan](https://github.com/batoulapps/adhan-js) library.
