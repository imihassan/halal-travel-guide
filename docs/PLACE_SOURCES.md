# Where places come from, and how to switch on Google, Foursquare and Yelp

| Badge | Meaning | Source |
|---|---|---|
| **Certified** | A halal certifier's certificate (number, expiry, photo) | Owners, travellers, or a certifier tag on OpenStreetMap |
| **Owner declared** | The owner says it is halal and uploaded proof | Owners in the app |
| **User confirmed** | Travellers visited and confirmed (name, date, note) | Travellers in the app |
| **From Google / Foursquare / Yelp** | Found by searching "halal" there. Not proof. | Search APIs, through our server |
| **Unverified** | Tagged halal on OpenStreetMap by a volunteer | OpenStreetMap |
| **Maybe halal** | Name or description mentions halal, or the cuisine is usually halal (Turkish, Lebanese, Pakistani, kebab…). Ask first. | OpenStreetMap |

The strongest evidence decides the badge. A place's page lists every source.

## How the keys are kept safe

The website and apps never contain these keys. They call our own small server,
`functions/api/places.ts`, which runs on Cloudflare next to the website at
`https://halal-travel-guide.pages.dev/api/places`. The keys are stored as Cloudflare secrets,
copied there from GitHub secrets by the deploy workflow. Only our websites (and the apps) may use it.

Each source is optional: add only the keys you want. Without any, the app uses OpenStreetMap only.

## Google Places (best coverage, costs money after the free monthly amount)

1. Go to https://console.cloud.google.com and sign in. Accept the terms if asked.
2. Top bar → project picker → **New project** → name `Halal Travel Guide` → **Create**.
3. **Billing** in the left menu → link a billing account (a card is required by Google).
4. Open https://console.cloud.google.com/apis/library/places.googleapis.com → **Enable** ("Places API (New)").
5. **APIs & Services → Credentials → Create credentials → API key**. Copy it.
6. Click the new key → **API restrictions → Restrict key → Places API (New)** → **Save**.
   (Leave "Application restrictions" as None: the key is used by our server, not by browsers.)
7. Recommended: **Billing → Budgets & alerts → Create budget**, e.g. US$10/month, so you get an email before costs grow.
8. In GitHub, add a repository secret named `GOOGLE_PLACES_KEY` with the key
   (https://github.com/imihassan/halal-travel-guide/settings/secrets/actions → New repository secret).

Notes: Google's terms do not allow showing their places on a non-Google map, so Google-only results appear
in the list, not on the map. Google charges per search after a free monthly allowance; each time someone
opens the Food tab in a new area is one search per category.

## Foursquare (free tier, can be shown on our map)

1. Sign up at https://foursquare.com/developers/signup.
2. In the developer console, **Create a new project** → name `Halal Travel Guide`.
3. Open the project → **Settings** (or **API Keys**) → **Generate Service API Key**. Copy it (shown once).
4. Add a GitHub repository secret named `FOURSQUARE_KEY`.

## Yelp (paid plans after a free trial)

1. Sign in at https://www.yelp.com/developers/v3/manage_app.
2. **Create New App**: name `Halal Travel Guide`, fill in the industry and contact fields, agree to the terms → **Create**.
3. Copy the **API Key**.
4. Add a GitHub repository secret named `YELP_KEY`.

Yelp requires showing that the information comes from Yelp with a link back, which the app does.

After adding any key, run https://github.com/imihassan/halal-travel-guide/actions/workflows/deploy-web.yml
→ **Run workflow** (or wait for the next update), and the source switches on.

## Certifier lists (HMA, ISNA, HMC, HFA, IFANCA, JAKIM, MUIS…)

Certifiers publish searchable lists on their own websites, but they do not offer them as open data, and copying
them without permission would break their terms. The app instead:
- lets owners and travellers add a certificate (certifier, number, expiry, photo), shown as **Certified**;
- links each certificate to the certifier's website so anyone can check it;
- uses certifier tags already on OpenStreetMap.

The clean way to show full lists is to ask certifiers for permission or a data feed. Many are happy to,
since it sends customers to their certified outlets.
