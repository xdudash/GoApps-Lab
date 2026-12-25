# Sinkhole — iOS app

A thin native shell around the web build in `../web`. There is no second copy
of the game: the shell loads the same files the browser does, so a change to
the web build reaches the app by running `./sync-web.sh` and rebuilding.

The App Store name is **Sinkhole: Swallow the Town** (see `../store/listing.md`); the
Xcode target and the folders are `Sinkhole`, the home-screen name is `Sinkhole`, and the
bundle id is `com.worldwork.sinkhole`.

## Open and run

```
./sync-web.sh && open Sinkhole.xcodeproj
```

Pick an iPhone simulator and press ⌘R. Nothing else is required to run it.

## Before the first device build or upload

1. Select the **Sinkhole** target → **Signing & Capabilities**.
2. Set **Team** to your Apple Developer account. Leave *Automatically manage
   signing* on.
3. The bundle identifier is `com.worldwork.sinkhole`. Change it here if you
   register a different one, and register the same value in App Store Connect.

## Upload to App Store Connect

1. Create the app record first: the bundle id above, the name, subtitle and
   categories from `../store/listing.md` (Casual primary, Action secondary).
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
| `GameViewController.swift` | Hosts the web view full-bleed, disables selection, the magnifier and bounce scrolling, locks portrait, and opens outside links in Safari. |
| `AppSchemeHandler.swift` | Serves `Sinkhole/web` over `sinkhole://app/…`. |

The game is served over a custom scheme rather than `file://` for two reasons:
it is built from ES modules, which the browser refuses to load from a file
origin, and local storage — progress, coins, settings — is not kept reliably
for a file origin. A custom scheme gives the page a real origin, so
both work and progress survives an app restart.

**Touch.** The shell turns off text selection, the magnifier, the callout menu
and rubber-band scrolling. Check on a real device that a drag starting near the
left edge does not trigger the system back gesture.

## What is deliberately not here

- **No ads.** No AdMob SDK, no tracking, which is what the privacy answers in
  `../store/listing.md` describe. Adding the SDK later means revisiting those
  answers and adding `NSUserTrackingUsageDescription`.
- **No analytics, no network calls.** The app reaches nothing.
- **No account, no server.** Progress lives on the device.

## Checklist before Archive

- [ ] `./sync-web.sh` run, so `Sinkhole/web` matches the current web build
- [ ] Team selected, bundle id matches the App Store Connect record
- [ ] Ran once on a real device, not only the simulator
- [ ] Played with a thumb on a real phone, not only with a mouse
- [ ] Sound plays after the first tap, and progress survives force-quitting
- [ ] `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` raised if this is a resubmission

## Status bar

This game has a light interface, so `Info.plist` sets a dark status bar
(`UIStatusBarStyleDarkContent`, `UIViewControllerBasedStatusBarAppearance` = false,
`UIUserInterfaceStyle` = Light) and the launch colour matches the web build.
