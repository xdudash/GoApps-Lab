# Flagly — iOS app

A thin native shell around the web build in `../web`. There is no second copy
of the game: the shell loads the same files the browser does, so a change to
the web build reaches the app by running `./sync-web.sh` and rebuilding.

## Open and run

```
open Flagly.xcodeproj
```

Pick an iPhone simulator and press ⌘R. Nothing else is required to run it.

## Before the first device build or upload

1. Select the **Flagly** target → **Signing & Capabilities**.
2. Set **Team** to your Apple Developer account. Leave *Automatically manage
   signing* on.
3. The bundle identifier is `com.worldwork.flagly`. Change it here if you
   register a different one, and register the same value in App Store Connect.

## Upload to App Store Connect

1. In App Store Connect, create the app record first: the bundle id above, the
   name and subtitle from `../store/listing.md`, Education as the primary
   category.
2. In Xcode choose **Any iOS Device (arm64)** as the destination.
3. **Product → Archive**, then **Distribute App → App Store Connect → Upload**.
4. Attach the screenshots from `../store/screenshots` (`6.9-*.png` and
   `6.5-*.png`) and paste the description, keywords and promo text from
   `../store/listing.md`.

`ITSAppUsesNonExemptEncryption` is already `false` in `Info.plist`, so the
export-compliance question is answered before upload and does not appear again.

## How the shell works

| File | What it does |
| --- | --- |
| `AppDelegate.swift` | Creates the window and the single view controller. |
| `GameViewController.swift` | Hosts the web view full-bleed, disables selection, the magnifier and bounce scrolling, keeps the status bar light, locks portrait, and opens outside links in Safari. |
| `AppSchemeHandler.swift` | Serves `Flagly/web` over `flagly://app/…`. |

The game is served over a custom scheme rather than `file://` for two reasons:
the game is built from ES modules, which the browser refuses to load from a
file origin, and local storage — scores, learning progress, settings — is not
kept reliably for a file origin. A custom scheme gives the page a real origin,
so both work and the player's progress survives an app restart.

## What is deliberately not here

- **No ads.** There is no AdMob SDK and no tracking of any kind, which is what
  the privacy answers in `../store/listing.md` describe. Adding the SDK later
  means revisiting those answers and adding `NSUserTrackingUsageDescription`.
- **No analytics, no network calls.** The app reaches nothing. It works on a
  plane.
- **No account, no server.** Progress lives on the device.

## Checklist before Archive

- [ ] `./sync-web.sh` run, so `Flagly/web` matches the current web build
- [ ] Team selected, bundle id matches the App Store Connect record
- [ ] Ran once on a real device, not only the simulator
- [ ] Sound plays after the first tap, and progress survives force-quitting
- [ ] `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` raised if this is a resubmission
