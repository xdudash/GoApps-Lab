# Tumble — iOS app

A thin native shell around the web build in `../web`. There is no second copy
of the game: the shell loads the same files the browser does, so a change to
the web build reaches the app by running `./sync-web.sh` and rebuilding.

The App Store name is **Tumble: Marble Jars** (see `../store/listing.md`); the
Xcode target, the home-screen name and the folders are all `Tumble`, and the
bundle id is `com.worldwork.tumble`.

## Open and run

```
./sync-web.sh && open Tumble.xcodeproj
```

Pick an iPhone simulator and press ⌘R. Nothing else is required to run it.

## Before the first device build or upload

1. Select the **Tumble** target → **Signing & Capabilities**.
2. Set **Team** to your Apple Developer account. Leave *Automatically manage
   signing* on.
3. The bundle identifier is `com.worldwork.tumble`. Change it here if you
   register a different one, and register the same value in App Store Connect.

## Upload to App Store Connect

1. Create the app record first: the bundle id above, the name, subtitle and
   categories from `../store/listing.md` (Puzzle primary, Casual secondary).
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
| `AppSchemeHandler.swift` | Serves `Tumble/web` over `tumble://app/…`. |

The game is served over a custom scheme rather than `file://` for two reasons:
it is built from ES modules, which the browser refuses to load from a file
origin, and local storage — levels, coins, shop items, settings — is not kept reliably
for a file origin. A custom scheme gives the page a real origin, so
both work and progress survives an app restart.

The game is played with taps on the jar shelf near the bottom of the screen,
so the shell turning off text selection, the magnifier, the callout menu and
rubber-band scrolling matters. Check on a real device that taps on the lowest
shelf row do not pull up the home indicator.

The shell's backdrop colour (shown for a moment before the first paint) is the
dark navy shared by the studio's shells; the launch screen colour in
`Assets.xcassets/LaunchBackground` is set to Tumble's walnut `#5A3A22`.

## What is deliberately not here

- **No ads.** No AdMob SDK, no tracking, which is what the privacy answers in
  `../store/listing.md` describe. Adding the SDK later means revisiting those
  answers and adding `NSUserTrackingUsageDescription`.
- **No analytics, no network calls.** The app reaches nothing.
- **No account, no server.** Levels, coins and stats live on the device.

## Checklist before Archive

- [ ] `./sync-web.sh` run, so `Tumble/web` matches the current web build
- [ ] Team selected, bundle id matches the App Store Connect record
- [ ] Ran once on a real device, not only the simulator
- [ ] Levels 1–3 played with a thumb; jars on the bottom shelf row are easy to hit
- [ ] Sound plays after the first tap, and progress survives force-quitting
- [ ] `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` raised if this is a resubmission
