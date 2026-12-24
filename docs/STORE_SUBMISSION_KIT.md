# Google Play Store & Apple App Store Submission Kit — MandateGuard

This checklist maps **exact 2026 review requirements** to what is already built in this repository so you can ship **MandateGuard** to **both Google Play and the Apple App Store** with minimal rejection risk.

---

## 1. Google Play Store Checklist (`android/`)

### Build & Technical Requirements
- **App ID:** `app.mandateguard.mobile`
- **Target SDK / Compile SDK:** `36` (meets August 2026 Play Store requirement)
- **Permissions Used:** `INTERNET` (only for opening official portal links / Capacitor WebView) & `POST_NOTIFICATIONS` (optional local 24h reminders). **ZERO `READ_SMS` or `RECEIVE_SMS` permissions!**
- **Build Signed Release AAB (for Play Console):**
  ```bash
  export KEYSTORE_PATH=/path/to/upload-keystore.jks
  export KEYSTORE_PASSWORD=...
  export KEY_ALIAS=...
  export KEY_PASSWORD=...
  npm run mobile:sync
  cd android && ./gradlew bundleRelease
  # Output: android/app/build/outputs/aab/release/app-release.aab
  ```

### Play Console Forms — Exact Answers
1. **Privacy Policy URL:** Host [`PRIVACY_POLICY.md`](../PRIVACY_POLICY.md) on GitHub Pages (or your domain) and paste the HTTPS URL.
2. **Data Safety Form:**
   - Does your app collect or share any of the required user data types? → **NO** (100% on-device local processing; zero servers, zero third-party SDKs, zero analytics, zero ads).
3. **Prominent Disclosure & Consent (NotificationListenerService):**
   - Already built in [`ProminentDisclosureModal.tsx`](../src/components/ProminentDisclosureModal.tsx)!
   - Shown **before** `openNotificationAccessSettings()` is triggered. User must explicitly tap **"I Agree & Continue"**.
   - **Record a 20-second screen video** showing: opening Cancel Hub → tapping Enable Auto-Read → Prominent Disclosure modal → Agree → Android Notification Access Settings toggle. Upload this link in Play Console review notes.
4. **Financial Features Declaration:**
   - Select: **"Personal finance / Budgeting / Bill & subscription tracking only"** (does NOT provide loans, banking, brokerage, crypto, or money transfers).
5. **Content Rating (IARC):** Everyone / All Ages.
6. **Reviewer Instructions (copy-paste into Play Console):**
   > MandateGuard requires no login. A clearly labeled sample demo inbox is pre-loaded so reviewers can test all screens immediately (Overview Radar, Mandate Vault, Renewal Calendar, SMS/Email Universal Parser, Teach Format trainer, Cancel Hub, and Dispute Generator). Android Notification Access is optional and strictly local on-device to detect recurring AutoPay/Pre-Debit alerts from SMS, UPI, email, and bank apps; OTPs and promos are dropped in memory and never stored or transmitted.

---

## 2. Apple App Store Checklist (`ios/`)

### Technical Requirements
- **Bundle ID:** `app.mandateguard.mobile`
- **Privacy Manifest:** [`ios/App/App/PrivacyInfo.xcprivacy`](../ios/App/App/PrivacyInfo.xcprivacy) included (`NSPrivacyTracking: false`, zero collected data types, `CA92.1` UserDefaults reason code).
- **Custom URL Scheme:** `mandateguard://` registered in `Info.plist` for Apple-approved **iOS Shortcuts Automation**.
- **Build & Upload (requires macOS + Xcode + Apple Developer account — \$99/yr):**
  ```bash
  npm run mobile:ios   # Builds web bundle, syncs ios/, opens Xcode
  # In Xcode: set Team → Signing & Capabilities → Product → Archive → Distribute to App Store Connect
  ```

### App Store Connect Forms & Guideline 4.2 Defense
1. **App Privacy Nutrition Label:** **Data Not Collected** (zero tracking, zero server storage).
2. **Guideline 4.2 (Minimum Functionality — Not a Thin Web Wrapper):**
   MandateGuard integrates genuine native iOS capabilities:
   - Custom URL scheme (`mandateguard://ingest`) for **Apple Shortcuts Automation**
   - Native scheduled 24-hour renewal reminders (`@capacitor/local-notifications`)
   - Native Clipboard AutoPay SMS scanner (`@capacitor/clipboard`)
   - Native status bar chrome (`@capacitor/status-bar`)
   - 100% offline execution with local storage, XML/`.eml` import, JSON/CSV export, self-learning format trainer, and `PrivacyInfo.xcprivacy`.
3. **Review Notes (copy-paste into App Store Connect):**
   > MandateGuard is a 100% offline subscription & AutoPay reminder app requiring no login or account. Because iOS restricts SMS inbox access, users can track recurring alerts via: (1) an optional user-configured Apple Shortcuts Automation forwarding matching texts to `mandateguard://ingest`, (2) 1-tap Clipboard scan, (3) pasted SMS/bank email alerts, (4) `.xml`/`.eml`/`.json` import, or (5) manual entry. A pre-loaded demo inbox is clearly labeled and can be cleared anytime. No data leaves the device.

---

## 3. Store Listing Copy (ASO Ready)

- **App Title (30 chars max):** `MandateGuard: AutoPay Tracker`
- **Subtitle / Short Description:** `Track UPI AutoPay, free trials & 24h pre-debit alerts offline`
- **Category:** Finance (Primary) · Utilities / Productivity (Secondary)
- **Keywords (iOS):** `autopay,upi,subscription,tracker,mandate,free trial,renewal,reminder,bill,offline,privacy,sihub`

---

## 4. Why Bank Format Changes Will Never Break This App (Architecture)

| Layer | File | Purpose |
|---|---|---|
| **1. Hot-Updatable JSON Rule Pack** | [`rulePack.ts`](../src/parser/rulePack.ts), [`rule-pack.json`](../public/rule-pack.json) | Update bank wording rules anytime via JSON import **without waiting for Play Store / App Store review**. |
| **2. Multi-Channel Ingestion** | [`smsParser.ts`](../src/parser/smsParser.ts), [`MandateNotificationListener.java`](../android/app/src/main/java/app/mandateguard/mobile/MandateNotificationListener.java) | Handles **SMS + UPI App Push + Raw Bank Email HTML (`.eml`)** — future-proof for **RBI's Jan 2027 rule** where HDFC/ICICI/Axis stop instant SMS for UPI payments `≤ ₹500`. |
| **3. Format-Independent Slot Extractor** | [`smsParser.ts`](../src/parser/smsParser.ts) | Strips balance/limit decoys (`Avl Bal`, `Credit Limit`), scores multi-currency money (`₹`/`$`/`€`/`£`), extracts diverse dates (incl. Hinglish `kal`/`aaj`), and scores intents with weights instead of brittle full-sentence regexes. |
| **4. Self-Learning Template Trainer** | [`templateLearner.ts`](../src/parser/templateLearner.ts), [`ScannerView.tsx`](../src/components/ScannerView.tsx) | Flags unseen low-confidence formats with **"Needs Review"** — user fixes once and MandateGuard saves a **PII-free structural template** so future alerts parse at 96% confidence automatically! |
| **5. Privacy Shield First** | `PrivacyFilter.java` + `smsParser.ts` | Always rejects OTPs, verification codes, and loan spam **before** learned templates or storage ever touch the message. |
