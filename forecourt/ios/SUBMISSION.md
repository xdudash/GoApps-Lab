# Submitting Forecourt

Everything here is ready except the two steps that need a Mac. This is the
order to do them in.

## On the Mac

1. `bash ios/sync-web.sh` — rebuilds the single file and puts it in the bundle.
   Do this after any change to the game, or the app ships an old build.
2. Open `ios/Forecourt.xcodeproj`, set the team, and run it on a real phone
   first. Check in this order, because these are the things a simulator hides:
   - the status bar is readable (dark text on the light app)
   - nothing is under the notch or the home indicator
   - the page does not bounce or rubber-band
   - it survives being backgrounded for a few minutes and coming back
   - the save survives force-quitting the app
3. Archive, and upload to App Store Connect.

## Already done in the repo

| | |
|---|---|
| Bundle id | `com.worldwork.forecourt` |
| Version | 1.0 (build 1) |
| Devices | iPhone only — deliberately, see below |
| Minimum iOS | 15.0 |
| Orientation | Portrait only |
| Encryption | `ITSAppUsesNonExemptEncryption` is already false |
| Icon | `ios/Forecourt/Assets.xcassets/AppIcon.appiconset/icon-1024.png` |
| Screenshots | `store/screenshots/6.9-*.png` and `6.5-*.png`, ten of each |
| Listing, keywords, ASO | `store/listing.md` |

**iPhone only** is on purpose. A universal build means Apple requires a
separate set of iPad screenshots and reviews the app on an iPad, where a
portrait-only phone layout is a column in the middle of a large screen. There
is nothing to gain and a rejection to lose.

## What to put in App Store Connect

- **Privacy**: Data Not Collected. The app makes no network requests at all —
  the game is one file inside the bundle, served over a private URL scheme, and
  there is no analytics, no advertising and no account.
- **Age rating**: 4+. No gambling, no loot boxes, no purchases, no user content.
- **Category**: Simulation, secondary Strategy.
- **Copyright**: World Work, s.r.o.

## The rejection worth planning for

**Guideline 4.3, "Spam"** — Apple rejects apps that are one more entry in a
saturated category, and dealership simulators are saturated. The defence is not
to argue; it is to make the listing and the first three screenshots show the
things no other game in the category has, which is what they now do: a service
book with named garages and dated work, a test record with the advisories a
tester wrote, and a wound-back odometer caught for fifty pounds.

If it is rejected under 4.3 anyway, reply with the specifics rather than a
general defence: the paperwork system, the mileage fraud, and the fact that a
buyer's objection is checked against the car rather than answered with a
slider. Those are verifiable in thirty seconds by anyone who opens the app.

**Guideline 4.2, "Minimum Functionality"** — any app built around a web view
attracts this. It helps that this one loads nothing from the network and works
in flight mode; say so if it comes up.

## Not in this version, on purpose

- No advertising. Adding AdMob later is a decision about the product, not a gap.
- English only.
- The save lives on the device. Reinstalling the app starts a new game.

## Status
- 21 Dec 2026: version 1.0 (build 1) submitted for App Review with two consumables
  (An Investor $1.99, A Big Investor $4.99). App Store Connect app id 6849904677.
  No Ads and Dealer Pass exist as drafts for the version that turns adverts on.
  China mainland excluded (games there need a licence). Privacy: Data Not Collected.
- Uploading: `Forecourt-Release.command` (unsigned archive, signed at export).
