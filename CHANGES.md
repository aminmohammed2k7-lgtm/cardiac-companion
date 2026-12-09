# Cardiac Companion 5.0

Added on top of 4.0. Dose logic, warning-sign wording and the other medical
rules are unchanged. The app still never works out a dose. New Amharic and
Afaan Oromo lines are drafts and are listed under "Version 5 strings" in
`docs/NEEDS-CLINICAL-REVIEW.md`. They are not verified.

The 4.0 note further down said saving and sharing files inside the Android
app still waited for Phase 5. That wait is finished in 5.0: a PDF, a backup
and a CSV open the phone's share sheet. Closing the sheet does not count as
saved. A browser still downloads the file.

## What is new, and the sample reload
- Settings opens a short page of what version 5 adds.
- One tap reloads the made-up sample record. A real record on the phone is
  not rewritten.
- Tests: `tests/page/v5-proof.test.js`.

## Closed-app reminders (December 2026)
- On Android, the app schedules the next week of medicine and warfarin
  times, and the penicillin morning, through `@capacitor/local-notifications`.
  They ring when the app is closed. A reminder never includes a dose.
  Medicine names appear only if the person already chose names for the
  calendar file. The made-up sample record is not scheduled.
- Settings has "Allow reminders" and "Send a test reminder in 1 minute",
  in English, Amharic and Afaan Oromo. The Amharic and Afaan Oromo lines
  are drafts and still need a native speaker.
- The calendar file stays, for people who also want the phone's own
  calendar to ring.
- The plugin, not the app's own manifest, asks for `POST_NOTIFICATIONS`,
  `SCHEDULE_EXACT_ALARM` (not `USE_EXACT_ALARM`), `RECEIVE_BOOT_COMPLETED`
  and `WAKE_LOCK`. `INTERNET` stays removed. `CAMERA` is still the only
  permission in the app's own manifest. Sharing a file adds no permission.
- Tests: `tests/core/alarms.test.js`, `tests/page/alarms.test.js`, and the
  permission check in `tests/android.test.js`.

## Visit summary as one QR code
- The clinic code is a short list: the name, the latest INR and the
  target range, the current medicines as entered, and the last few
  readings. It is one symbol, version 10 or smaller, so a phone can scan
  it. The payload is not a web address. A longer record drops the extra
  lines rather than adding a second code.
- The PDF is unchanged and still has the full visit summary.
- Encoder and decoder: `www/js/core/qr.js` (byte mode, error correction M,
  versions 1 to 20). The visit code does not use the splitter. No new
  package is loaded when the app runs.
- Tests: `tests/core/qr.test.js`, `tests/page/qr.test.js`.

## On-phone models (under 25 KB together, no network)
- **Camera pulse quality.** `www/pulse-quality.js` uses weights in
  `www/pulse-quality-weights.js`, trained by `tools/train-but-ppg.js` on
  the Brno University of Technology Smartphone PPG Database (BUT PPG),
  version 2.0.0 (Nemcova, Smisek, Vargova, Marsanova, Vitek, Smital,
  Filipenska, Sikorova and Galik, 2024, doi:10.13026/tn53-8153). Made-up
  camera windows are mixed in, because a model trained only on BUT PPG hid
  some clean phone readings. A poor signal still shows no number. A dark
  finger or an open lens is refused before the model. An uneven rhythm
  still uses the fixed rules. It is still not a medical device. Notes:
  `docs/pulse-quality-model.md`.
- **Missed marks and low supply.** `www/js/core/risk.js` with
  `www/js/risk-weights.js`, trained only on made-up logs by
  `tools/train-risk.js`. It may add a gentle reminder when the person's own
  last 14 days show unmarked doses, or a supply they entered that may run
  low. It says nothing until at least four marks are recorded. It never
  suggests a dose and never shows a milligram number. The older missed-dose
  and low-supply alerts stay.
- Tests: `tests/pulse-quality.test.js`, `tests/core/risk.test.js`,
  `tests/page/risk.test.js`. The weight-file size check is in the risk test.

## Camera and oximeter check
- Settings, "Compare camera pulse with an oximeter". Type whole numbers
  from 20 to 250 for up to 20 people. From 15 pairs the card shows the
  mean difference and a simple agreement band (the mean, plus or minus
  1.96 standard deviations). The card says this is not a clinical study.
- Stored under `cc-bench`, not inside a person's record, and not in the
  backup. Clearing all data removes it.
- Tests: `tests/core/bench.test.js`, `tests/page/bench.test.js`.

## Picture mode
- Off until Settings turns it on. Today shows big picture buttons: taken,
  missed, show the nurse, warning signs. The warfarin number is the saved
  dose, not a calculation. Medicine rows show the name, not the strength.
  A screen reader still hears the words.
- Tests: `tests/page/easy.test.js`.

## Time in range on the Ethiopian calendar
- The warfarin setup still shows the same time-in-range percent. Under it,
  a bar of that same percent is labelled with the Ethiopian months of the
  same 180-day window. The sentence says it is not a new result. No dose
  is suggested. The time-in-range calculation itself was not changed.
- Tests: `tests/page/inr-calendar.test.js`.

## Saving files on Android
- `@capacitor/filesystem` and `@capacitor/share` add no permissions. The
  app writes the file to its cache and opens the share sheet.
  `www/js/platform/files.js` is the only place that talks to those plugins.
  A PDF, a backup and a CSV use it. The family update uses the same
  sheet, as plain text. If the person closes the sheet, that is not
  treated as saved or sent. In a browser the old download path is
  unchanged, and the family update is still copied.
- Tests: `tests/page/files.test.js`, `tests/page/family.test.js`.

## Version labels
- 5.0.0 in `package.json` and `package-lock.json`. Android `versionName`
  `5.0` and `versionCode` 2. The page header comment says 5.0.

# Cardiac Companion 4.0 (Android, in progress)

Phase 2 of the 4.0 work order: the app now runs as an Android app
built with Capacitor 8. The web files moved into `www/`; `tools/pulse-lab.html`
is the developer tool for the camera study and is not shipped. Records and
health wording are unchanged. Saving and sharing files inside the Android
app waited for Phase 5 when this note was written (finished in 5.0, above).
On the website, reminders ring only while the page is open, plus the
calendar file. Closed-app reminders on Android are the 5.0 section above.

The website (cardiac-companion.vercel.app) is built from these pages.
Amin turned Vercel deploys on for the competition demo on 13 October 2026,
and every push to `main` runs `npm run build:web` and publishes `dist/`
(see `docs/demo-build.md`).

## Pulse hints and signal line (27 October 2026, waiting for Amin's review)
- **One hint for every poor camera reading** (`hintFor()` in
  `www/pulse-quality.js`): too dark, lens not covered, too bright, moving,
  pressure changing, weak signal, or "keep your finger still and fully cover
  the camera" when no single measure fits. Shown one at a time, while
  measuring and when a reading is refused, in English, Amharic and Afaan
  Oromo. The fixed rules are unchanged: the same features, cut-offs and
  decisions. A hint is words only.
- **"Signal: good" or "Signal: poor" on the camera screen**, with a thin bar
  for the 0–100 confidence when the signal is good. A poor reading still
  shows no number.
- **What the person sees differently:** a refused reading shows the one hint
  that fits, where it used to show the same "keep your finger still" line
  every time. That line is still used when nothing else fits.
- **Honest status:** the rules are fixed thresholds, tuned on synthetic
  signals. They have not been trained or validated on real recordings. This
  is a wellness estimate only. The Amharic and Afaan Oromo texts are drafts
  that need a native-speaker check (`docs/NEEDS-CLINICAL-REVIEW.md`, item 10).
- **Tests:** `tests/pulse-quality.test.js` section 11 (each hint on synthetic
  signals, each cut-off at its edge, the order, the model path);
  `tests/page/pulse-quality.test.js` (the signal line, the hint on the page,
  the words in all three languages). `tests/pulse-signals.js` gains a
  `pressure` case and a `ramp` option.
- No new permission, dependency, network call or stored data.

## Human polish (October 2026, merged with main on 26 October 2026)
The look, the words that are not health wording, and the code layout were
made plainer. Nothing medical changed. The full report is
`docs/HUMAN-POLISH-FINAL.md`, and how it was merged with main is in
`docs/MERGE-NOTES.md`.
- **One set of design tokens** (`www/css/app.css`, reasons in
  `docs/DESIGN-DECISIONS.md`): seven type sizes, one spacing scale, one 8px
  corner radius, and field and text contrast made for bright sun.
  `tests/look.test.js` keeps every rule on them. The demo banner, welcome
  screen, PIN lock and guided tour from main use the same tokens.
- **The stylesheet and the strings moved out of `index.html`**, into
  `www/css/app.css` and `www/js/strings.js`.
- **A question box in the app's own language** replaces the browser's
  `confirm()` and `prompt()`, including the four questions main added
  (delete pulse recordings, exit demo, restore a backup, clear all data).
  Back and Escape answer No, and focus starts on the safe answer.
- **Language** in the header is one 44px control that opens the phone's own
  list. The welcome screen keeps its three language buttons.
- **Plain English** for buttons, empty lists and messages that are not
  health wording (12 strings, listed in `docs/NEEDS-CLINICAL-REVIEW.md`
  section 4a), plain punctuation in the docs and comments, and plain section
  comments instead of box-drawing banners.
- **Unused strings and styles removed.** 38 keys that nothing showed any
  more left all three languages.
- **Found bug 8** (a damaged record is replaced by an empty one) is logged in
  `docs/android/FOUND-BUGS.md` and waits for Amin.

## Pulse signal-quality model (October 2026, waiting for Amin's review)
- **Second check on every camera reading** (`www/pulse-quality.js`): rates
  the raw camera signal good or poor, with a confidence from 0 to 100. A
  poor reading shows no number, live or at the end, and asks the person to
  keep the finger still and cover the camera. It never changes a number.
  The "not a medical device" line is unchanged.
- **Fixed rules until there is data**, then a small logistic-regression
  model trained by `tools/train-pulse-quality.js` (`npm run train:pulse`)
  from readings recorded next to a pulse oximeter. Weights live in
  `www/pulse-quality-weights.js` (empty for now).
- **Hidden recording mode** (Settings, then tap "About" seven times): saves
  each reading's raw signal with the oximeter's number, exports a CSV.
  Stored apart from anyone's record. How to use it:
  `docs/pulse-quality-model.md`.
- `ppg-engine.js` gains a read-only `rawWindow()`; nothing it computes
  changed. No new dependency, no network, no new permission.
- New wording and the uneven-rhythm question: `docs/NEEDS-CLINICAL-REVIEW.md`
  item 8.

## Demo quick wins (15 October 2026, approved by Amin)
- **Guided tour** after "Try the sample record", and again from "Take the
  tour" on the sample banner: the penicillin card (Show to the nurse), the
  warfarin card (the app never works out a dose), the warning signs, the
  language switch and the visit summary. A plain card and an outline, no
  animation. Skip, Done, Android's back button and Escape close it. It
  saves nothing and runs only on the sample (`tests/page/tour.test.js`).
- **First screen** says who the app is for (young people in Ethiopia with
  rheumatic heart disease, and their families), that it works offline and
  sends nothing, and that it comes in three languages with the Ethiopian
  calendar. The language buttons are on it too. The buttons follow their
  own `data-lang`, not their position.
- **Sample banner** introduces Hana (made up, 19, Addis Ababa, monthly
  penicillin and warfarin) and has a "Take the tour" button. On a phone the
  buttons go under the words, which fixes the narrow Afaan Oromo column.
- **Sample record in three languages:** notes, the medicine's purpose, the
  Medical ID text and the nurse's order (`www/js/demo.js`). Switching
  language relabels them on the sample only, and only text nobody edited.
  The penicillin order keeps the exact English dose line in every language.
- **Demo clean-up:** the empty "No name yet" person is no longer listed next
  to the sample (it stays on the phone; Exit demo returns to it), and the
  untapped Taken button is no longer filled green, here or for real records.
- No health or warning wording changed. New Amharic and Afaan Oromo text is
  listed in `docs/NEEDS-CLINICAL-REVIEW.md` (items 4 to 6) for checking.

## Competition clean-up (15 October 2026)
- **Camera pulse is on everywhere** (Amin's decision, `docs/android/DECISIONS.md`):
  the web demo and the Android app, debug and release. The Android app now
  asks for `CAMERA` (only when "Measure with camera" is tapped); the camera
  hardware stays optional. The "not a medical device" line now sits right
  under the button, and the two show and hide together
  (`tests/page/camera-note.test.js`). No wording changed.
- **No backup reminder on the sample record.** It is made-up data, so the
  "Back up your record" card no longer shows while demo mode is on.
- **Deploy test** matches `vercel.json` again (deploys on, `dist/` only), and
  `docs/demo-build.md` describes the live site.
- **README:** live demo link and screenshots (`docs/screenshots/`).
- **Version labels:** 4.0 in `package.json`, the Android `versionName` and
  the page header. `docs/PROJECT-RULES.md` moved to `docs/PROJECT-RULES.md`.
- **`docs/NEEDS-CLINICAL-REVIEW.md`** lists the disclaimer change of
  13 October and the camera texts for clinical and language review.

## Removed (web-only, not needed in an app)
- **Service worker** (`sw.js`) and its registration. The files are inside the
  app, so it works offline without one.
- **Web-app manifest** built at start-up, with its two large icons. The
  launcher icon and splash are Android resources now.
- **"Add to home screen"** row in Settings and the install prompt behind it.
- **"Storage is protected / may be cleared"** line in Settings, and the
  request behind it (`navigator.storage.persist`). An app's own files are
  never cleared by the system. The backup line stays.
- **Following changes made in another browser tab.** An app has one window.
- **Google Fonts.** Onest and Noto Sans Ethiopic are bundled in `www/fonts/`
  with their OFL licences, so nothing is loaded from the internet.

The words for these removed rows and toasts were kept at first, because
removing wording goes through Amin. The human polish pass then removed them
with the other unused keys. `docs/MERGE-NOTES.md` asks Amin to confirm that.

## Android
- **Android's back button** closes the top panel, then a form that is open
  (as its own Cancel button would), then goes back to Today, and only then
  leaves the app (`tests/page/back.test.js`).
- **Android's font size**: the app's text no longer grows by itself (that
  broke the layout). Instead, on the very first launch, a large Android font
  size (1.15 or more) switches on the app's own Large text, which the person
  can change in Settings as before.
- **Edge to edge**: the header, the tab bar and the panels keep clear of
  the status bar, the navigation bar and camera cut-outs, in light and dark
  themes. The bar icons follow the theme.
- **Privacy in the manifest**: no cloud backup and no device-transfer copy,
  and no INTERNET permission. CAMERA is the only permission. See
  `docs/android/PERMISSIONS.md`.
- `.github/workflows/android.yml`: on every push, the tests run and a debug
  APK is built and kept as a download.

## Icons
- The launcher icon, a themed icon for Android 13 and later, a white
  heartbeat icon for notifications (used from Phase 4) and the launch
  screen are drawn from one vector copy of the logo by
  `tools/icons/make-icons.py`. The launch screen is the logo on the page
  colour (#EEF1EE, or #0D1311 when the phone is in dark mode).
- v3.2's 512 px and maskable icons inside `index.html` were damaged (their
  image data fails its checksum), so browsers could not show them when the
  website was added to a home screen. The 192 px copy was intact, and the
  new drawings were measured from it.

## Encrypted backups and PIN lock
- **Backups are encrypted.** "Back up now" asks for a passphrase (6 characters
  or more, typed twice) and saves a JSON file holding only `version`, `salt`,
  `iv` and `ciphertext` (base64), with the method named: PBKDF2-SHA256 with
  310,000 rounds and a random salt, then AES-256-GCM with a random IV, all on
  the phone (`www/js/secure.js`, Web Crypto, no new dependency). There is no
  unencrypted choice.
- **Restoring** asks for the passphrase. A wrong one says so clearly and lets
  the person try again. Backups made before this change still restore, with a
  warning that they are not protected.
- **Optional PIN lock** (Settings > PIN lock, off by default): 4 to 6 digits,
  stored only as a salted PBKDF2 hash. The lock shows when the app opens and
  when it comes back to the screen. It does not show when the app's own share
  sheet or file picker closes. Five wrong PINs mean a 30-second wait, which is
  saved, so closing the app does not skip it. "Forgot PIN?" explains that
  without an account the only way in is to clear all data, and offers to do
  that after a warning. The PIN and its tries are kept in `cc-global` and are
  never put in backups.
- New words in English, Amharic and Afaan Oromo. These are not health wording,
  but a native speaker should still check the Amharic and Afaan Oromo.
- Tests: `tests/secure.test.js` and `tests/page/security.test.js`.
- `README.md` and `LICENSE` (Apache-2.0, as chosen in `docs/android/DECISIONS.md`).

# Cardiac Companion 3.2.2 (web, 5 October 2026)

The first step towards the Android app (version 4.0, see
the 4.0 work order). The medical logic now lives in `js/core/`
with automated tests, and three small fixes were made. Records and wording
are unchanged. Deploy `index.html`, `sw.js`, `ppg-engine.js` and the
`js/core/` folder together. The service-worker cache is bumped to v7.

## Fixed
- **Moving a medicine's time** no longer moves today's "taken" mark onto
  another dose. With doses at 08:00 and 20:00 and the 08:00 one taken,
  moving 20:00 to 07:00 used to show 07:00 as taken and 08:00 as not.
- **Tablets a week** on the warfarin card are shown only when every day's
  dose is an exact whole, half or quarter tablet. Otherwise only the mg
  total is shown. A week with one 3 mg day on 5 mg tablets used to say
  "6½ tablets a week" for 6.6, which is a rounded figure the app must never
  show.
- **After more than 400 days away**, the most recent missed days get their
  dose lists (it used to be the oldest), so "This week" and the visit
  summary count unmarked doses as "not recorded" again.

## Added
- `npm test` runs every check: the calendars against an independent method
  for every day from 1901 to 2099, every rule in the app guide's "Features
  and logic", all three languages, and the earlier design and camera tests.
- `docs/android/`: the API map, the v3.2 baseline, the suspected bugs and
  what was decided (`FOUND-BUGS.md`), and which test covers which rule.

# Cardiac Companion 3.2

A plainer look, so the app reads like a medical record rather than an app
template. Copy `index.html` and `sw.js` over the old ones and deploy
(`ppg-engine.js` is unchanged). The service-worker cache is bumped to v6.
Records, features and wording are unchanged apart from the notes below.

## Changed
- **Flat and plain throughout.** White cards with a 1px border instead of
  floating rounded panels. Buttons, fields and chips are rounded rectangles
  (8px) instead of pills and circles. No shadows, inset "3D" button edges,
  glows or coloured dots. The rules are in the comment at the top of the
  stylesheet.
- **Nothing moves.** No fade-in on opening, no sliding panels, no buttons
  that shrink or sink when pressed. Colours change quickly instead.
- **Warfarin card** is an ordinary card now, not a dark green block. The
  dose is still the biggest number on the page (56px instead of 80px).
- **Quieter labels.** Counts ("0/3", the weekday) are plain text. Only
  states (taken, missed, below / in / above range) are outlined tags.
  Headings are lighter (no extra-bold), and the one-line subtitles under
  each page title are gone.
- **Drawn marks instead of characters.** INR results use drawn arrows and
  a tick (with the status in words for screen readers). "What this week
  shows" uses an info, alert or tick mark instead of a dot. The warning-sign
  buttons end in a drawn arrow, and the ✓ and × characters are drawn icons.
- **Header and nav.** The bell and settings icons stand alone. The
  Ethiopian date is plain text (it was gold). The chosen tab has a bar along
  its top edge on phones and a tinted background on the desktop rail.
- **Touch targets.** Main buttons and fields are 48px tall and small
  buttons, chips and icon buttons 44px on phones (the icon buttons were 36
  to 40px). With a mouse on a wide screen they are 40px and 36px.

## Fixed
- English text no longer says "dose(s)" or "day(s)": the number picks the
  word ("1 dose due now", "3 doses due now"). Amharic and Oromo are
  unchanged.
- The weight chart's dates no longer run into each other on a phone.
- The camera pulse can be reached again. Its "Measure with camera" button
  and panel were missing from the page, so tapping any reading tile stopped
  with an error and the pulse rhythm question (Regular / Irregular / Not
  sure) never appeared.

## Added
- `tests/look.test.js` (`node tests/look.test.js`, 14 checks): fails if
  pills, shadows, gradients, press or slide motion, all-caps, extra-bold
  type or text characters used as icons come back, or if controls shrink
  below 48px / 44px.

# Cardiac Companion 3.1

Adds an optional camera pulse measurement. Copy `index.html`, `sw.js` and
the new `ppg-engine.js` into the same folder and deploy. All three are
needed. `pulse-lab.html` and `tests/` are for developers. The service-worker
cache is bumped to v5 and now also stores `ppg-engine.js` for offline use.
Existing records are untouched.

## Added
- **Measure with camera**, in the pulse entry on the Today page. A fingertip
  over the back camera and its light for about a minute gives a pulse rate.
  "Use this reading" puts it in the pulse field, where it can still be
  edited. Saved readings are marked "(camera)" on the summary and in exports,
  and keep their details (beats used, signal quality, beat-to-beat
  variation and whether it was reliable). Typing a different number drops
  the camera details.
- **Beat-to-beat variation (RMSSD, SDNN)** is shown only when the engine
  judges it reliable. Otherwise a plain reason is shown instead.
- **"Uneven beats" note.** The wording is neutral and never names a
  condition. It pre-selects "Irregular" in the rhythm question, and the
  person can change it.
- **ppg-engine.js**: the signal engine, usable on its own (see its header).
- **pulse-lab.html**: a developer dashboard that shows the wave, intervals,
  quality, HRV, camera details and hook log live, with JSON and CSV export.
- **tests/**: `node tests/ppg-synthetic.test.js` (49 checks on simulated
  signals) and `node tests/pulse-monitor.mock.test.js` (27 checks of the
  camera logic in a mock browser).

## Before real patients use it
1. **Clinical sign-off.** This changes the app's charter, which said it is not
   a measuring device. The wording of the camera screen, the "uneven beats"
   note, and whether variability should be shown at all need approval by the
   responsible clinician.
2. **Real-world validation.** Everything so far is tested on simulated
   signals only, and several rules were tuned against the same simulator.
   Compare with a pulse oximeter or a 60-second manual count on the phones
   patients actually use (e.g. TECNO, itel, Infinix, Samsung A-series),
   including dark skin, cold hands, and people with atrial fibrillation.
3. **Atrial fibrillation.** Some beats never reach the fingertip (pulse
   deficit), so the camera, like a finger on the wrist, can count fewer
   beats than the heart makes. Variability is not meaningful in AF and is
   hidden when beats are uneven.
4. **Translations.** The Amharic and Oromo camera texts are drafts and need a
   native speaker's review.
5. **Phones without a controllable light** (some browsers, older iPhones) get a
   "measure next to a bright lamp or window" note. Accuracy there is
   unknown.

# Cardiac Companion 3

Drop-in replacement: copy `index.html` and `sw.js` over the old ones and deploy.
Existing records upgrade automatically on first open (the old data is kept
untouched under `cc-state-v2` as a fallback). The service-worker cache is
bumped to v4 so phones pick up the new version.

## Added
- **Reminders.** The app now actually reminds. There is a notification at
  each dose time (and once more an hour later if unmarked) while the app is
  open or recently used. An "Add reminders to my calendar" file makes the
  phone's own calendar ring even when the app is closed. Calendar titles
  never include doses, and include names only if the person chooses.
- **Backup and restore.** One file for everyone on the phone. Persistent
  storage is requested, and there is a gentle backup reminder.
- **INR.** Target range, in/below/above marking, time in range
  (Rosendaal), next-test countdown, weekly dose saved with every result,
  dose-change history and typo checks. The app still never suggests a dose.
- **Warning signs.** Bleeding, stroke, fainting and severe chest pain (get
  help now). Sore throat with fever, bruising and breathlessness lying flat
  (call today). Each opens a full-screen help card with call buttons and a
  medical ID ("I take warfarin").
- **Emergency contacts**: ambulance (907 by default), clinic, family member.
- **Medicines.** Several times a day, every other day, chosen weekdays, or
  as needed. ¼ / ½ / ¾ tablets with pictures. Editing keeps a change
  history. Warfarin tablet strength and supply. A low-supply warning at
  7 / 14 / 21 days.
- **Missed-dose and late-injection reasons** (one tap), shown on the summary.
- **Penicillin.** 14-day and custom intervals, lateness per injection,
  12-month completion against the 80% standard, and a "show to the nurse"
  card with the doctor's written order.
- **Fasting mode.** Detects Abiy Tsom and Ramadan, and records fasting periods.
- **New medicine or remedy log** (antibiotic, painkiller, herbal).
- **Pregnancy prompt** for women on warfarin (private, off the family share).
- **Visit summary.** Covers "since last visit", with an English doctor copy
  (plus an optional copy in Amharic or Afaan Oromo), an on-screen view, a
  PDF, and honest adherence (unopened days count as "not recorded").
- **People on this phone** (caregiver profiles), large text, times shown in
  both clocks, due dates in both calendars.

## Removed or replaced
- The stress slider (1 to 10) is replaced by a two-question PHQ-2 mood check
  every two weeks.
- Phone notifications about your own taps ("Dose recorded") are gone.
- Symptom "context" buttons that were never saved are replaced by severity
  and at rest / when active per symptom, saved with the day.
- The Ethiopian-calendar card and the MM/DD switch are replaced by both
  calendars on every due date.

## Before real patients use it
1. **Translation review.** All new Amharic and Afaan Oromo text needs a
   bilingual health worker's check, especially warning signs, the pregnancy
   note and the PHQ-2 questions.
2. **Clinical sign-off** on the fixed wording (warning signs, fasting advice).
3. **True alarms when closed** need a thin native wrapper (e.g. Capacitor
   Local Notifications). Test on TECNO / itel / Infinix phones.
4. If you ever add a server (SMS, Telegram, sync), Ethiopia's Personal Data
   Protection Proclamation 1321/2024 requires explicit consent for health
   data and local storage of personal data.
