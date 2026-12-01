# Turning on real accounts (Supabase)

Supabase is the online database and login service. The free plan is enough to launch.

1. Create a free account at https://supabase.com and click **New project**. Pick a region close to most of your users and save the database password somewhere safe.
2. In the project, open **SQL Editor → New query**, paste everything from `supabase/schema.sql` and click **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. Put them in two places:
   - On your computer: copy `.env.example` to `.env` and paste them in.
   - On GitHub (for the website): repository **Settings → Secrets and variables → Actions → Variables**, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The next push rebuilds the site.
   The anon key is designed to be public; the database rules in `schema.sql` protect the data.
5. **Authentication → URL Configuration**:
   - Site URL: `https://imihassan.github.io/halal-travel-guide/`
   - Redirect URLs: add `https://imihassan.github.io/halal-travel-guide/**`, `https://halal-travel-guide.pages.dev/**` and `halaltravelguide://**`
6. **Authentication → Providers**:
   - **Email** is on by default.
   - **Google**: create an OAuth client in Google Cloud Console (APIs & Services → Credentials), add the callback URL Supabase shows you, then paste the client ID and secret into Supabase.
   - **Apple**: needs the Apple Developer account (see STORE_RELEASE.md). Create a Services ID and key for "Sign in with Apple", then paste them into Supabase. Add `com.imihassan.halaltravelguide` under "Authorized Client IDs" for the iPhone app.

## Premium later

- `profiles.plan` is `free` or `premium`. Users cannot change it themselves.
- Payments write rows to `subscriptions` (provider `stripe`, `apple` or `google`) from a server webhook using the service role key. A trigger keeps `profiles.plan` in sync automatically.
- In the app, `useAuth().isPremium` and `hasFeature(user, 'offline_guides')` decide what to unlock.
- Suggested services: Stripe Checkout for web, RevenueCat for App Store and Google Play purchases (it can call the same webhook).

## Moderation

Certificates and owner claims are saved with status `submitted`. To mark one as checked, set its `status` to `verified` (or `rejected` to hide it) in **Table Editor → halal_sources**.
