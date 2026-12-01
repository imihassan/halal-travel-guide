# Publishing to Google Play and the App Store

The apps are built in the cloud with **EAS** (Expo Application Services), so you do not need Xcode or Android Studio.

## What you need

| | Google Play (Android) | App Store (iPhone) |
|---|---|---|
| Account | Google Play Console developer account | Apple Developer Program membership |
| Cost | US$25 one time | US$99 per year |
| Sign up | https://play.google.com/console/signup | https://developer.apple.com/programs/enroll/ |
| Wait | Identity check, a few days | Usually 1–2 days (longer for an organisation, which needs a D-U-N-S number) |
| Extra | New personal accounts must run a closed test with at least 12 testers for 14 days before going public | A Mac is **not** needed with EAS |

Also needed for both stores:
- A free Expo account: https://expo.dev/signup
- A **privacy policy** web page (the app uses location, photos and accounts).
- Screenshots (phone sizes), a 512×512 icon, a short and a full description.
- Answers to the data safety (Google) and privacy "nutrition label" (Apple) questions: location (not stored on our servers), account email and name, user photos and reviews.

## Steps

```bash
npm install -g eas-cli
eas login
eas init                       # links the project to your Expo account (once)

# Android
eas build -p android --profile production
eas submit -p android

# iPhone
eas build -p ios --profile production
eas submit -p ios
```

For a quick test on your own Android phone first: `eas build -p android --profile preview` gives an APK link you can install directly.
For iPhone testing, `eas submit -p ios` uploads to **TestFlight**, where you can invite testers before releasing.

## App details already set

- App name: Halal Travel Guide
- Android package / iOS bundle ID: `com.imihassan.halaltravelguide` (change in `app.json` before the first upload if you want another; it cannot be changed after publishing)
- Permissions: location (nearby places, prayer times, Qibla), notifications (adhan reminders), photo library (photos and certificates)

## Before going public

- Turn on Supabase (docs/SUPABASE_SETUP.md); demo mode keeps data on each phone only.
- Use a map tile provider (MapTiler, Stadia Maps, Thunderforest; free tiers exist) and set `EXPO_PUBLIC_TILE_URL`, as OpenStreetMap's own tile server is not meant for published apps.
- Apple requires "Sign in with Apple" whenever Google sign-in is offered on iPhone; this is already built in.
