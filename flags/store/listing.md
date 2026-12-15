# App Store listing — Flags

Everything App Store Connect asks for, ready to paste. Character limits are
noted; the values below are inside them.

> **Before submitting:** the name has not been checked for availability on the
> App Store. "Flags" alone is certainly taken. Check the proposed name and the
> two alternates below before creating the record.

---

## Name — 25 / 30 characters

```
Flagly — Flags & Capitals
```

Alternates, in order of preference:

```
Flagly: World Flags Quiz        (24)
Atlas Drill: Flags & Capitals   (29)
```

## Subtitle — 28 / 30 characters

```
Learn every country on Earth
```

## Promotional text — 152 / 170 characters

Editable without a new build, so this is the line to change for seasonal pushes.

```
188 countries, five modes and a searchable atlas. Learn the flags and capitals of the whole world, then drill the ones you keep forgetting.
```

## Keywords — 89 / 100 characters

No spaces after commas: Apple counts them. Words already in the name and
subtitle are not repeated here, because Apple indexes those fields too.

```
flag,flags,capital,capitals,country,countries,geography,quiz,atlas,world,trivia,learn,map
```

## Description — 4000 characters maximum

```
Learn the flags and capitals of all 188 countries — and find out which ones you
only think you know.

Flagly asks four kinds of question and mixes them through every run: which
country owns this flag, what is the capital of this country, which country is
pinned on the globe, and which country has this capital. The wrong answers are never random. A flag question offers the
flags that actually look alike; a capital question offers neighbours from the
same region. Guessing by elimination does not work here, which is the whole
point.

FIVE MODES
• Sprint — twenty questions against one clock. A wrong answer adds five seconds
  instead of ending the run, so a mistake costs you time, not the attempt.
• Time Attack — sixty seconds. Every correct answer is a point, every wrong one
  costs two.
• Survival — three lives, no clock, questions without end.
• Marathon — every country in a region, start to finish.
• Weak Spots — a run built from your own history: the countries you get wrong
  and the ones you have never met.

A GLOBE YOU CAN READ
A hand-drawn globe spins round to show you where a country actually is. It is
there in the questions, on the answer card after a mistake, and on every
country's page — so a flag, a name and a place on Earth are learned together.

AN ATLAS, NOT JUST A QUIZ
All 188 countries with flag, capital and region, searchable by either name.
Every country is marked with what you personally know: not met, met, or learned.
A country counts as learned after three correct answers in a row — one lucky
guess is not knowledge.

SIX REGIONS
Drill Europe, Africa, Asia, the Americas or Oceania on their own, or take the
whole world. Each region keeps its own record, so your Europe best is never
flattered by an easy world run.

A DAILY CHALLENGE
One run a day, the same twenty questions for every player, one attempt. No
retries and nothing to buy that changes it.

AFTER EVERY RUN
A full review: every question with the right answer, wrong ones first, your own
guess beside it, and your accuracy broken down by region. This is the part that
teaches.

BUILT HONESTLY
Flags are drawn as shapes rather than photographs, so nothing blurs on a large
screen and nothing needs a licence. Where a flag carries a coat of arms this app
does not pretend to draw it — those countries are asked as capital questions
instead. Teaching a wrong flag is worse than not asking.

Everything is stored on your device. There is no account, no sign-in, and
nothing to subscribe to.
```

## What's New — first release

```
First release. 188 countries, five modes, six regions, a searchable atlas and a
daily challenge.
```

## Category

- Primary: **Education**
- Secondary: **Games › Trivia**

Education as primary is deliberate: the atlas and the learning progress make it
a study app, and the Education charts are far less crowded than Trivia.

## Age rating

**4+**. No objectionable content of any kind. Answer every questionnaire item
"None". The app has no web view, no user-generated content and no chat.

## Privacy — App Privacy answers

**Data Not Collected.** Every answer is "No":

| Question | Answer |
|---|---|
| Contact info | Not collected |
| Health & fitness | Not collected |
| Financial info | Not collected |
| Location | Not collected |
| Sensitive info | Not collected |
| Contacts | Not collected |
| User content | Not collected |
| Browsing history | Not collected |
| Search history | Not collected |
| Identifiers | Not collected |
| Usage data | Not collected |
| Diagnostics | Not collected |

This is true of the current build, which has **no advertising SDK and no
analytics**. If AdMob is switched on later this section must be rewritten:
AdMob collects Identifiers and Usage Data at minimum, and the answers above
would become false. A privacy label that is wrong is a rejection and, after
release, a removal.

## Export compliance

Uses no encryption of its own. Set in `Info.plist`:

```xml
<key>ITSAppUsesNonExemptEncryption</key>
<false/>
```

## Support and marketing URLs

```
Support:   https://naoberuky.com/dev
Marketing: https://naoberuky.com/dev
```

A support URL is mandatory and must resolve to a real page with a way to reach
you. A dead link is a Guideline 1.5 rejection.

## Review notes

```
No account is needed. All content is on-device. Tap PLAY to start a run; the
atlas and statistics are reachable from the home screen.
```

## Screenshots

See [`screenshots/`](screenshots/). Seven captioned screenshots, generated from the
real build rather than mocked up.

| File | Shows |
|---|---|
| `6.9-1` | Home: rating, modes, regions, learning progress |
| `6.9-2` | A flag question with lookalike options |
| `6.9-3` | The searchable atlas |
| `6.9-4` | The post-run review |
| `6.9-5` | Records by mode and region |
| `6.9-6` | Statistics and missions |
| `6.9-7` | A globe question |

Sizes: `6.9-*.png` at 1320×2868 (iPhone 6.9"), `6.5-*.png` at 1242×2688.
Those two cover every current iPhone requirement; Apple scales the rest.

## What is still missing before this can be submitted

1. **The name is unverified.** "Flagly" has not been checked for availability
   or trademark conflict. Check it before creating the App Store Connect
   record, and keep the subtitle in step if the name has to change.
2. **Nobody outside the team has played it.** See `../../docs/process.md` —
   the feel pass is a gate, not a nicety. A handful of TestFlight testers,
   including one child, would catch what we cannot see any more.
3. **It has never run on a real device.** The simulator does not tell you
   about touch size, sound through the speaker, or how the globe performs on
   an older phone.

Done since the last pass: the Xcode project exists at `../ios` (a WKWebView
shell around the web build, no ads, no network), and the 1024 icon is in its
asset catalog.

## Signing and identifiers

- Bundle id: `com.worldwork.flagly` — set in the project, must match the record.
- Team: not set in the project. Pick the World Work account in Signing &
  Capabilities on first build.
- `ITSAppUsesNonExemptEncryption` is `false` in `Info.plist`, so the export
  compliance question is already answered.

## A note on the screenshots

They were captured from the real build in a desktop browser, so the type is
Inter; on an iPhone the same build falls back to San Francisco. Everything
else — layout, colours, data — is what the app shows. If that bothers you,
recapture them from the simulator once the app runs there.
