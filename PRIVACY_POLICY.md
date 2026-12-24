# Privacy Policy — MandateGuard

**Effective Date:** December 24, 2026  
**Developer / Contact:** MandateGuard Team (`https://github.com/YoginManiya/mandateguard`)

## 1. Overview
MandateGuard is a **local-first, privacy-first** personal utility that helps users track recurring payments, UPI AutoPay mandates, Card Standing Instructions, free trials, and renewal dates.

**We do not collect, transmit, store, sell, or share any personal or financial data on any server.**

## 2. Data We Access & Why (100% On-Device)

### Android Notification Access (Optional)
If you explicitly consent after viewing the in-app Prominent Disclosure dialog and enable **Notification Access** in Android Settings, MandateGuard reads incoming notifications **strictly locally** from messaging, UPI, email, and major banking apps solely to detect recurring payment / AutoPay / Pre-Debit alerts.
- **One-Time Passwords (OTPs), verification codes, personal chats, and promotional spam** are discarded immediately in memory and **never stored**.
- **Account numbers longer than 4 digits** are masked locally (e.g., `••••4821`).
- MandateGuard **does NOT request** the restricted `READ_SMS` or `RECEIVE_SMS` permissions on Google Play.

### iOS (iPhone) Shortcuts Automation & Clipboard (Optional)
iOS does not allow third-party apps to read your SMS inbox directly. Any alert text you voluntarily forward via Apple Shortcuts (`mandateguard://ingest`) or check via the **Check Clipboard SMS** button is parsed strictly on-device.

### Local Notifications (Optional)
If enabled, notification permission is used exclusively to schedule **on-device** 24-hour pre-debit renewal reminders.

### User-Imported Files & Manual Entries
XML backups, `.eml` email alerts, JSON/CSV imports, custom `rule-pack.json` files, learned format skeletons (PII-free), and manual entries remain solely in your device's local app storage.

## 3. Data Collection, Sharing & Third-Party SDKs
- **Backend servers:** None
- **Account login / sign-up:** None
- **Advertising SDKs:** None
- **Analytics / Crash trackers:** None
- **Data sold or shared with third parties:** None

## 4. Data Retention & Deletion
All data stays on your device until you delete it. You can:
- Delete individual mandates inside the Mandate Detail drawer.
- Erase **all local data permanently** via **Cancel Hub → Wipe All Local Data**.
- Revoke Android Notification Access anytime via **Android Settings → Apps → Special app access → Notification access**.
- Uninstall the app to remove all stored data immediately.

## 5. External Portal Links
Cancel Hub provides convenience links to official external portals (such as `upihelp.npci.org.in`, bank `sihub.in` portals, Google Play, Apple Support, and `cms.rbi.org.in`). Those websites are governed by their own privacy policies.

## 6. Children's Privacy
MandateGuard is not directed to children under 13 and collects no personal data from anyone.

## 7. Changes to This Policy
Updates will be published in this repository and reflected in the app's in-app Privacy Policy modal.
