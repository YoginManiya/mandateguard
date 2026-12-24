# MandateGuard — Android, iPhone (iOS) & Web AutoPay SMS Guard

> **Never get hit by a forgotten ₹1,950 free trial or silent UPI AutoPay debit again.**

MandateGuard is a **cross-platform mobile app (Android + iPhone)** and **offline-first PWA** powered by **Capacitor 8** that detects **24-hour RBI Pre-Debit Notifications**, converting free trials, price hikes, duplicate mandates, high authorization caps, and zombie debits — **100% locally on your device** (zero cloud uploads, zero login, zero ads).

---

## Android & iPhone Support

| Platform | Project Folder | How SMS / Alerts Are Captured | Notifications |
|---|---|---|---|
| **Android** (Play Store & APK) | [`android/`](./android) | Automatic background capture via `MandateNotificationListener.java` (reads bank/UPI/SMS notifications locally without restricted `READ_SMS` permission) + `mandateguard://ingest` + XML import | Native 24h Pre-Debit alerts (`@capacitor/local-notifications`) |
| **iPhone / iOS** | [`ios/`](./ios) | Apple-approved **iOS Shortcuts Automation** (`Message Contains "AutoPay" / "Pre-Debit" / "mandate"` → opens `mandateguard://ingest?sender=SMS&body=...`) + 1-tap Clipboard Scan + manual entry | Native 24h Pre-Debit alerts (`@capacitor/local-notifications`) |
| **Web / PWA** | [`src/`](./src) | Paste/batch SMS, Quick Try templates, Android SMS Backup XML/JSON/TXT import | Browser notification prompt + offline Service Worker |

*(An optional offline-only sideload Kotlin reference with `SmsReceiver.kt` and zero `INTERNET` permission is also included in [`android-bridge/`](./android-bridge/README.md).)*

---

## Build & Run

### 1. Web / PWA & Tests
```bash
npm install
npm test          # Run SMS parser, reconciler & iOS deep-link unit tests
npm run lint      # Zero-warning oxlint check
npm run build     # Build production web bundle
npm run dev       # Local dev server
```

### 2. Android App (APK / Android Studio)
```bash
npm run mobile:sync               # Build web assets & sync into android/ and ios/
cd android && ./gradlew assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```
Or open directly in Android Studio: `npm run mobile:android`.
GitHub Actions (`.github/workflows/build-mobile.yml`) also builds and uploads **`mandateguard-android-debug-apk`** automatically on every push!

### 3. iPhone (iOS) App (Xcode on macOS)
```bash
npm run mobile:ios                # Build web assets, sync ios/, and open Xcode
```
Once installed on iPhone, follow **Cancel Hub → iPhone (iOS) SMS Automation** inside the app to set up the 60-second Apple Shortcuts message rule so AutoPay texts forward straight into MandateGuard.

---

## What Problems It Solves (Market Research)

Full report: [`docs/MARKET_RESEARCH.md`](./docs/MARKET_RESEARCH.md)

- **Free Trial → Surprise Charge Trap**: Flags ₹0/₹1/₹2/₹5 verification mandates the moment a full renewal or Pre-Debit SMS arrives.
- **Buried 24-Hour RBI Pre-Debit Alerts**: Dedicated countdown radar with RBI non-peak execution windows (before 10:00 AM, 1:00–5:00 PM, after 9:30 PM).
- **Fragmented Cancellation**: Direct playbooks for **NPCI MyUPI (`upihelp.npci.org.in`)**, **Google Pay / PhonePe / Paytm / BHIM**, **7 Bank SIHUB Portals**, **Google Play**, **Apple Subscriptions**, **eNACH**, and **RBI Ombudsman**.
- **Price Hikes, Duplicates & Zombie Debits**: Automatic risk detection across merchants and UPI apps.
- **Zero-Cloud Privacy Shield**: OTPs and promotional loan spam are dropped **in memory** before storage; long account numbers are masked (`••4821`).
- **1-Click Dispute Letter Generator**: Pre-fills grievance text with merchant, amount, date, and UMN/UMRN reference ID.

---

## Project Structure

```text
mandateguard/
├── android/                     # Real Capacitor Android Gradle project (MandateNotificationListener + PrivacyFilter + Plugin)
├── ios/                         # Real Capacitor iOS Xcode project (Swift Package Manager + mandateguard:// URL scheme)
├── .github/workflows/           # CI workflow: web tests/build + Android APK artifact + macOS iOS build job
├── android-bridge/              # Reference Kotlin NotificationListener & offline no-INTERNET SmsReceiver
├── docs/MARKET_RESEARCH.md      # 2026 Indian & global AutoPay market analysis
├── public/                      # PWA manifest, favicon SVG, offline service worker
└── src/
    ├── components/              # Overview, Mandates, Calendar, Scanner, CancelHub, MobileSetupPanel, Drawer, Modal
    ├── data/                    # Cancel playbooks, merchant catalog, sample SMS inbox
    ├── parser/                  # smsParser.ts + reconciler.ts + unit tests
    ├── types/                   # TypeScript domain models
    └── utils/                   # mobileBridge.ts (Capacitor), storage.ts, dispute.ts, mandateFormat.ts
```

---

## Privacy Guarantee

MandateGuard has **no backend server**, **no telemetry**, **no authentication**, and **no ad SDKs**. Every SMS or notification stays strictly on your device and can be exported or wiped anytime from **Cancel Hub → Local Data & Privacy Controls**.
