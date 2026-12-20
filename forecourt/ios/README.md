# Forecourt — iOS app

A thin native shell around the web build in `../web`. There is no second copy
of the game: the shell loads the same files the browser does, so a change to
the web build reaches the app by running `./sync-web.sh` and rebuilding.

The App Store name is **Forecourt: Exact Measure** (see `../store/listing.md`); the
Xcode target, the home-screen name and the folders are all `Forecourt`, and the
bundle id is `com.worldwork.forecourt`.

## Open and run

```
./sync-web.sh && open Forecourt.xcodeproj
```

Pick an iPhone simulator and press ⌘R. Nothing else is required to run it.

## Before the first device build or upload

1. Select the **Forecourt** target → **Signing & Capabilities**.
2. Set **Team** to your Apple Developer account. Leave *Automatically manage
   signing* on.
3. The bundle identifier is `com.worldwork.forecourt`. Change it here if you
   register a different one, and register the same value in App Store Connect.

## Upload to App Store Connect

1. Create the app record first: the bundle id above, the name, subtitle and
   categories from `../store/listing.md` (Simulation primary, Strategy secondary).
2. In Xcode choose **Any iOS Device (arm64)** as the destination.
3. **Product → Archive**, then **Distribute App → App Store Connect → Upload**.
4. Attach the screenshots from `../store/screenshots` (`6.9-*.png` and
   `6.5-*.png`) and paste the description, keywords and promo text.

`ITSAppUsesNonExemptEncryption` is already `false` in `Info.plist`, so the
export-compliance question is answered before upload.

## How the shell works

| File | What it does |
| --- | --- |
| `AppDelegate.swift` | Creates the window and the single view controller. |
| `GameViewController.swift` | Hosts the web view full-bleed, disables selection, the magnifier and bounce scrolling, keeps the status bar light, locks portrait, and opens outside links in Safari. |
| `AppSchemeHandler.swift` | Serves `Forecourt/web` over `forecourt://app/…`. |

The game is served over a custom scheme rather than `file://` for two reasons:
it is built from ES modules, which the browser refuses to load from a file
origin, and local storage — the save game itself — is not kept reliably for a
file origin. Losing a career to a file:// quirk would be unforgivable. A custom scheme gives the page a real origin, so
both work and progress survives an app restart.

**Touch matters more here than in the other games.** The whole game is one
swipe, so the shell turns off text selection, the magnifier, the callout menu
and rubber-band scrolling. Check on a real device that a swipe starting near
the left edge does not trigger the system's back gesture, and that a swipe
starting at the bottom does not pull up the home indicator.

## What is deliberately not here

- **No ads.** No AdMob SDK, no tracking, which is what the privacy answers in
  `../store/listing.md` describe. Adding the SDK later means revisiting those
  answers and adding `NSUserTrackingUsageDescription`.
- **No analytics, no network calls.** The app reaches nothing.
- **No account, no server.** The save lives on the device.

## Checklist before Archive

- [ ] `./sync-web.sh` run, so `Forecourt/web` matches the current web build
- [ ] Team selected, bundle id matches the App Store Connect record
- [ ] Ran once on a real device, not only the simulator
- [ ] Several figures cut with a thumb, not a trackpad — a mouse draws a
      cleaner line than a finger, and the star thresholds were set with a mouse
- [ ] Sound plays after the first tap, and stars survive force-quitting
- [ ] `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` raised if this is a resubmission

## Adverts (off in 1.0)

Version 1.0 ships without AdMob. To turn adverts on in an update:
1. `web/js/monet.js`: `ADS_ON = true`.
2. Add the Swift packages `swift-package-manager-google-mobile-ads` (12.x, product GoogleMobileAds)
   and `swift-package-manager-google-user-messaging-platform` (3.x, product GoogleUserMessagingPlatform)
   to the Forecourt target, and add `ADS` to Swift Active Compilation Conditions.
3. Info.plist: `GADApplicationIdentifier` (the AdMob app ID), `NSUserTrackingUsageDescription`,
   and Google's `SKAdNetworkItems` list (commit 044787e has all three).
4. `Monetization.swift`: put the real ad unit IDs in `AdConfig`.
