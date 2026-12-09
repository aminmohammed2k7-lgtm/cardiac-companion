# Permissions and backups

What the Android app may do on the phone, and why. Phase 2 of the work order
(4.0 work order, task 10) and `DECISIONS.md`.

## The app asks for one permission: CAMERA

`android/app/src/main/AndroidManifest.xml` asks only for `CAMERA` (see
"Camera" below), and removes
`INTERNET` with `tools:node="remove"`, so even a library that asks for it
can't add it back. Without `INTERNET`, Android doesn't let the app reach
the network at all. That's a privacy promise anyone can check (safety
charter rule 3).

The app works without it because Capacitor serves the app's own files
(`www/`) from inside the APK. The WebView loads `https://localhost/`, and
Capacitor answers those requests itself; nothing goes over a network. The fonts
are bundled too (`www/fonts/`).

Debugging still works: `chrome://inspect` talks to the WebView over the USB
cable (adb), not over the internet.

**If removing `INTERNET` ever breaks something on a phone,** put the plain
`<uses-permission android:name="android.permission.INTERNET" />` back, and
write here what broke and why the app needs it. Don't do it silently.

### Permissions Android adds by itself

The merged manifest (what is really in the APK) can list a permission that
no one asked for:

- `org.cardiaccompanion.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` comes
  from AndroidX. It is a *signature* permission private to the app, which
  lets the app's own parts talk to each other. The person is never asked
  about it, and it gives no access to anything.

The GitHub Actions build prints the APK's final list in its log (step
"Permissions in the APK"). Phase 8 checks the release build the same way.

### Later phases

- **Version 5** (this branch) adds reminders that ring when the app is
  closed, through `@capacitor/local-notifications`. The plugin's own
  manifest asks for `POST_NOTIFICATIONS` (the person is asked from
  Settings, Allow reminders), `SCHEDULE_EXACT_ALARM` (never
  `USE_EXACT_ALARM`), `RECEIVE_BOOT_COMPLETED` and `WAKE_LOCK`. The app
  file above still asks only for `CAMERA`. `INTERNET` stays removed.
- **Phase 4** in the old work order is this same reminder step.
- **Camera pulse** is on in every build (Amin's decision, 15 October 2026,
  `DECISIONS.md`). See "Camera" below.
- **Never:** `CALL_PHONE` (call buttons only open the dialer),
  `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, `USE_EXACT_ALARM`.

## Camera

`CAMERA` is in the main manifest, so debug and release builds both have it.
It is for the camera pulse estimate only:

- Android asks the person the first time they tap "Measure with camera".
  Capacitor's WebView asks for it when the page calls `getUserMedia`; the
  app never asks at start-up. If the person says no, the pulse is typed in
  as before.
- Frames stay in memory while measuring and are never saved or sent. The
  app still has no internet permission.
- `android.hardware.camera` and `android.hardware.camera.flash` are marked
  `required="false"`, so phones without a camera or a light can still
  install the app from Google Play.
- The "not a medical device" line is shown beside the button and on the
  camera screen, in all three languages.

`tests/android.test.js` fails if any other permission is asked for, or if
the camera hardware becomes required. Google Play's Data safety form must
say the app uses the camera (Amin's job, Phase 8).

## Backups are off

Health data never leaves the phone, so Android's own copies are off:

| Setting | What it stops |
|---|---|
| `android:allowBackup="false"` | Google Drive backup on Android 6 to 11, and transfer to a new phone on Android 6 to 11 |
| `android:fullBackupContent="false"` | The same, said a second way for Android 6 to 11 |
| `android:dataExtractionRules` → `res/xml/data_extraction_rules.xml` | Android 12+: cloud backup **and** device-to-device transfer. Since Android 12, `allowBackup="false"` alone no longer stops the transfer to a new phone, so every storage area is excluded from both |

People move their record with the app's own backup file (Settings → Your
data → Back up now), which they choose where to send.

`tests/android.test.js` fails if any of this changes.
