# Cashronicle for Android

## Install the demonstration

Open the **Android internal** workflow for the intended commit and download **Cashronicle-demo** while signed in to GitHub. Extract the ZIP. Compare the APK against the checksum from that run using `sha256sum -c Cashronicle-demo.apk.sha256` or `Get-FileHash .\Cashronicle-demo.apk -Algorithm SHA256` in PowerShell. Open the APK on a test phone, allow that installer if prompted, install and revoke that permission afterwards. Each internal build uses a fresh certificate, so remove an earlier demo before installing a different build. Removing an app erases its local data.

Choose **Explore demo**. All entries are synthetic. Try the week selector, transaction search, spending groups, recurring candidates, twin, forecast eligibility, goal and offline evidence examples. No Metro, Expo Go, account or backend is needed. Connected screens are excluded from the demo experience.

## Build on Linux

Use Node 24.24.0, npm 11.21.3, JDK 17, Python 3, OpenSSL, unzip and Android SDK command-line tools. Set ANDROID_HOME and JAVA_HOME. Install platform-tools, platforms;android-36, build-tools;36.0.0 and ndk;27.1.12297006 via sdkmanager. Run from apps/mobile.

```sh
npm ci
npm run check
bash build.sh
```

Prebuild regenerates the ignored Android directory. Maintain configuration in app.config.js and build.sh. Release output goes to dist/Cashronicle-demo.apk. The script validates the signing certificate, package, blocked permissions and embedded bundle and prints the precise size and SHA-256. A temporary signing key is discarded at exit. Use a 64-bit Android 7.0 or later test device. Target SDK is 36.

| APP_VARIANT | Application ID | Output |
|---|---|---|
| demo (default) | com.cashronicle.mobile.demo | Internal APK |
| staging | com.cashronicle.mobile.staging | Internal APK |
| production | com.cashronicle.mobile | Android App Bundle |

For a connected build, export APP_VARIANT, API_ORIGIN, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY before running the same build script. Both origins must be HTTPS without paths. Only use the public sb_publishable_ key. Add the exact redirect URLs for the variant in Supabase, for example com.cashronicle.mobile.staging://auth/verify and com.cashronicle.mobile.staging://auth/recover. Use the originating device for PKCE. Provision P02–P09 services separately. Never put secrets in client configuration.

Production additionally requires STORE_PATH (absolute keystore path), STORE_PASSWORD, KEY_ALIAS and KEY_PASSWORD supplied by an external signing environment. Collect android/app/build/outputs/bundle/release/app-release.aab. Increment versionCode before distribution. No publishing task is configured.

## Verify

- From the repository root, run the engineering baseline and database jobs described in .github/workflows/ci.yml. Android CI installs its own lockfile. Regenerate sample.json with python fixture.py from this directory after approved ledger changes.
- The release smoke test uses API 30 and 35 x86_64 emulators, 900×1600 and 1080×2400 pixels. It installs the downloaded build, switches off data and Wi-Fi, records Android launch time and exercises accessible controls via UI Automator. Review the Android-30 and Android-35 artifacts. Launch time is the activity measurement and excludes the wait before UI inspection.
- Before real data, test a physical ARM64 phone and a low-memory device. Check large fonts, TalkBack, system back, rotation, reduced motion, keyboard overlap, process death, biometric changes and task-switcher previews.
- With synthetic staging users, test verification and recovery redirects, MFA, revoked sessions, shared device account changes, denial of each permission, export cleanup and irreversible deletion on a disposable account. Interrupt a CSV preview, reopen import history and confirm once. Compare dashboard details, twin cutoffs, forecasts and scenario results against the web client at identical revisions. Check incomplete coverage, stale assistant answers and memory deletion.
- Reassess npm audit findings and SDK upgrades before release. Keep build inputs trusted. Production signing, hosted staging, release performance profiling and Play review remain separate gates.

Android 14 and later require DETECT_SCREEN_CAPTURE for the Expo screen protection module to register its platform callback during startup. The client does not read media or transmit screenshots. Only synthetic emulator CI captures test evidence.
