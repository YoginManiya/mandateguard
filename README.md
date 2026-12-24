# MandateGuard — Local-First SMS AutoPay & Subscription Guard

> **Never get hit by a forgotten ₹1,950 free trial or silent UPI AutoPay debit again.**

MandateGuard reads bank & UPI AutoPay SMS **100% locally on your device** (zero cloud uploads, zero login, zero ads) to catch **24-hour RBI Pre-Debit Notifications**, converting free trials, price hikes, duplicate mandates, high authorization caps, and zombie debits — and gives you 1-tap cancellation playbooks for **NPCI (`upihelp.npci.org.in`)**, bank **SIHUB portals**, UPI apps, and app stores.

---

## Why We Built This (Market Research)

See the full report in [`docs/MARKET_RESEARCH.md`](./docs/MARKET_RESEARCH.md).

Real problems solved:
- **Free Trial → Surprise Charge Trap**: Detects ₹0/₹1/₹2/₹5 verification mandates and alerts you the moment a full renewal or Pre-Debit SMS arrives.
- **Buried 24-Hour RBI Pre-Debit Alerts**: Highlights upcoming AutoPay debits & RBI non-peak execution windows (before 10:00 AM, 1:00–5:00 PM, after 9:30 PM).
- **Fragmented Cancellation Across 4+ Portals**: Direct playbooks for **NPCI MyUPI (`upihelp.npci.org.in`)**, **Google Pay / PhonePe / Paytm / BHIM**, **HDFC / ICICI / SBI / Axis / Kotak / Federal / IndusInd SIHUB**, **Google Play**, and **Apple Subscriptions**.
- **Price Hikes, Duplicates & Zombie Charges**: Automatically detects sneaky price increases, duplicate active mandates for the same merchant across different UPI apps, high max-amount caps, and post-cancellation charges.
- **Zero-Cloud Privacy Shield**: OTPs and promotional loan spam are rejected **in memory** before storage, and long account/card numbers are masked (`••4821`).
- **1-Click Dispute & RBI Ombudsman Letter Generator**: Pre-fills complaint text with merchant, amount, date, and UMN/UMRN reference ID.

---

## Tech Stack

- **Web / PWA**: React 19 + TypeScript + Vite + Vanilla CSS (installable offline PWA with Service Worker)
- **SMS Parser Engine**: Zero-dependency deterministic parser (`src/parser/smsParser.ts` + `src/parser/reconciler.ts`) supporting HDFC, ICICI, SBI, Axis, Kotak, IDFC FIRST, IndusInd, Yes Bank, Federal, PNB, BoB, Canara, Amex, PhonePe, GPay, Paytm, BHIM, Card SI, and eNACH
- **Import Formats**: Single/batch raw SMS paste, **Android "SMS Backup & Restore" XML**, JSON, TXT
- **Export Formats**: JSON backup & CSV spreadsheet export
- **Android Companion Bridge**: Ready-to-integrate Kotlin files under [`android-bridge/`](./android-bridge/README.md) with both **Play Store (`NotificationListenerService`)** and **Offline Sideload (`READ_SMS` with no `INTERNET` permission)** flavors
- **Testing**: Vitest unit tests covering real Indian SMS formats, privacy blocking, trial detection, price hikes, duplicates, and zombie charges

---

## Quick Start

```bash
npm install
npm run dev       # Start local dev server
npm test          # Run SMS parser & reconciler unit tests
npm run build     # Type-check and build production bundle
```

---

## Project Structure

```text
mandateguard/
├── android-bridge/              # Kotlin NotificationListener + Offline SmsReceiver + PrivacyFilter
│   ├── AndroidManifest.snippet.xml
│   ├── MandateNotificationListener.kt
│   ├── PrivacyFilter.kt
│   ├── SmsReceiver.kt
│   └── README.md
├── docs/
│   └── MARKET_RESEARCH.md       # 2026 Indian & global AutoPay market analysis
├── public/
│   ├── favicon.svg              # App icon
│   ├── manifest.webmanifest     # PWA manifest
│   └── sw.js                    # Offline service worker
└── src/
    ├── components/              # Overview, Mandates, Calendar, Scanner, CancelHub, Drawer, Modal
    ├── data/                    # Cancel playbooks, merchant normalization, sample SMS inbox
    ├── parser/                  # smsParser.ts + reconciler.ts + unit tests
    ├── types/                   # Core TypeScript domain types
    └── utils/                   # localStorage persistence, CSV/JSON export, Dispute generator
```

---

## Privacy Guarantee

MandateGuard has **no backend server**, **no telemetry**, **no authentication**, and **no ad SDKs**. Every SMS you paste or import stays strictly inside your browser's `localStorage` and can be exported or wiped at any time from **Cancel Hub → Local Data & Privacy Controls**.
