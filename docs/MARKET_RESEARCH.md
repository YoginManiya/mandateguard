# MandateGuard — Market Research & Product Strategy (2026)

## Executive Summary

Across India and global markets, **UPI AutoPay, Card Standing Instructions (SI), and free-trial mandates** have exploded across OTT streaming, AI tools, cloud storage, productivity apps, fitness, and fintech. While setting up an AutoPay mandate takes **3 seconds**, **forgetting to cancel one costs users thousands of rupees per year**.

Existing subscription trackers fall into two broken buckets:
1. **Manual-only trackers** (Subby, SubTrack, ClearSubs, etc.) — users forget to log every ₹1/₹2 trial mandate they approve, so the app misses the exact charges that hurt most.
2. **Cloud SMS expense trackers** — users increasingly refuse to upload their personal bank SMS inbox to third-party servers due to privacy distrust, ads, and predatory loan upsells.

**MandateGuard** fills the gap: a **100% local, privacy-first SMS-powered AutoPay & Subscription Guard** built around India's real payment rails (UPI AutoPay, Credit/Debit Card SIHUB, eNACH) and the RBI E-Mandate Framework.

---

## Key Problems Users Face Today (Validated Findings)

| Pain Point | Real-World Evidence | How MandateGuard Solves It |
|---|---|---|
| **1. "Free Trial → Surprise Charge" Trap** | Users approve ₹1/₹2 verification mandates (e.g., AI student plans, OTT, Canva, design tools) and forget before full renewal (₹1,950–₹2,499 debits). | Detects ₹0/₹1/₹2/₹5 trial verification SMS and flags `trial_converting` the moment a real renewal or Pre-Debit Notification arrives. |
| **2. Buried 24-Hour RBI Pre-Debit Alerts** | Under the **RBI E-Mandate Framework (updated 2026)**, issuers MUST send a **Pre-Debit Notification (PDN) at least 24 hours before every debit**. Users miss them under OTPs & promo spam. | Dedicated **24h Urgent PDN Radar** highlights upcoming debits, exact countdown, and RBI non-peak execution windows (before 10:00 AM, 1:00–5:00 PM, after 9:30 PM). |
| **3. Fragmented Cancellation Across 4+ Portals** | Mandates live across **Google Pay, PhonePe, Paytm, BHIM, bank SIHUB portals, NetBanking eNACH, Google Play, and Apple**. Users don't know where to cancel or hit merchant dark patterns. | **Cancel Hub** links directly to the centralized **NPCI Kill Switch (`upihelp.npci.org.in` / MyUPI)**, bank **SIHUB portals (`sihub.in/managesi/<bank>`)**, UPI apps, and app stores — with step-by-step guides. |
| **4. Price Hikes & Silent Annual Drains** | Streaming/SaaS plans quietly raise prices (e.g., ₹649 → ₹799) and small recurring charges add up unnoticed. | **Price Hike Detector** flags increases ≥ ₹10 or ≥ 5% vs prior charge; **Yearly Silent Drain** translates weekly/monthly/quarterly plans into true annual cost. |
| **5. Zombie Charges & Duplicate Mandates** | Users cancel in a merchant app, think they're done, and get charged anyway — or accidentally authorize the same merchant on two UPI apps. | **Zombie Charge Alert** warns if a debit/PDN hits after you mark a mandate cancelled; **Duplicate Mandate Detector** spots two active mandates for the same merchant. |
| **6. High Max-Amount Mandate Caps** | Many merchants register mandates with a ₹5,000–₹15,000 ceiling for a ₹199 plan. | **High Cap Warning** flags mandates where `maxAmount >= 2 × recurringAmount`. |
| **7. Severe SMS Privacy Distrust** | Reddit/Play Store users refuse cloud SMS access and hate apps that monetize financial SMS with ads or loan spam. | **Zero-Cloud Privacy Shield**: 100% on-device parsing, automatic OTP & promo rejection before storage, masked account numbers (`••1234`), no login, no ads, no analytics. |
| **8. Failed Cancellation Escalation** | When banks/merchants don't revoke unauthorized mandates, users don't know how to raise a UPI dispute or RBI Ombudsman complaint. | **1-Click Dispute Letter Generator** pre-fills merchant, amount, date, UMN/Ref ID, and RBI Ombudsman escalation text. |

---

## Platform & Google Play SMS Policy Strategy

Google Play heavily restricts `READ_SMS` (requiring a `Permissions Declaration Form`), and **iOS blocks third-party SMS inbox access completely**. To ship reliably on both stores without breaking privacy:

1. **Web / PWA (This App — Cross-Platform)**:
   - Works offline on Android, iOS, and desktop.
   - Supports **Quick Paste / Share SMS**, **Android SMS Backup XML import**, JSON/CSV import, and manual entry.
2. **Android Play Store Build (`NotificationListenerService` Mode)**:
   - Reads incoming bank/UPI **notifications** locally instead of requesting restricted `READ_SMS`, filtering strictly to known bank/UPI sender packages (`com.google.android.apps.messaging`, bank apps, UPI apps) and stripping OTPs in memory before persistence.
3. **Android Offline / Sideload Edition (`READ_SMS` Mode)**:
   - Zero `INTERNET` permission in `AndroidManifest.xml` (verifiable privacy guarantee inspired by open-source Indian trackers like Kosh).
   - Reference Kotlin implementation included under [`android-bridge/`](../android-bridge/README.md).

---

## Competitive Gap Matrix

| Feature | Manual Trackers (Subby/ClearSubs) | Cloud Expense Apps | **MandateGuard** |
|---|---|---|---|
| Zero Cloud / No Login / No Ads | ✅ | ❌ | ✅ |
| Automatic Indian Bank & UPI SMS Parsing | ❌ | ✅ | ✅ |
| 24h RBI Pre-Debit Notification Countdown | ❌ | ❌ | ✅ |
| Free Trial → Paid Conversion Detection | Manual only | ❌ | ✅ Automatic |
| Price Hike / Duplicate / Zombie Alerts | ❌ | ❌ | ✅ Automatic |
| NPCI (`upihelp.npci.org.in`) + SIHUB Guides | ❌ | ❌ | ✅ Built-in |
| OTP & Promo Privacy Shield (Auto-Drop) | N/A | Partial | ✅ Built-in |
| RBI Dispute / Chargeback Letter Draft | ❌ | ❌ | ✅ Built-in |

---

## December 2026 NPCI MyUPI Shift & Why We Don't Scrape NPCI

- In **December 2026**, NPCI removed website OTP login on `upihelp.npci.org.in` (to eliminate OTP-phishing scams) and moved **MyUPI** strictly inside **20 supported UPI & bank apps** (BHIM, PhonePe, Paytm, Navi, super.money, Popclub, INDmoney, FamApp, Jupiter, PayZapp, YONO SBI, Kotak, BOI, Indian Bank, UCO, Yes Bank, CUB, KVB, SIB, TMB). **Google Pay, Amazon Pay, CRED & WhatsApp Pay are not on MyUPI yet.**
- Third-party apps **cannot** legally query NPCI's internal MyUPI APIs without an NPCI PSP/TPAP license.
- **MandateGuard's solution:**
  1. **Official MyUPI App Launcher (`MyUPI Hub`)**: Searchable 34-app icon grid that launches the installed Android UPI/bank app directly (via `launchAppOrUrl` + `<queries>`), shows exact Dec 2026 tap-by-tap paths, and falls back to official portals/app stores.
  2. **Bulk Portal Mandate Importer (`portalImporter.ts`)**: Paste lines/CSV/tables copied from MyUPI, GPay, PhonePe, Paytm, or SIHUB straight into MandateGuard with instant preview & duplicate checking.
  3. **Future Regulated Auto-Fetch Path**: **RBI Account Aggregator (Sahamati)** consent-based bank statement API (`FIU` partner integration) to legally auto-detect recurring debits & eNACH mandates with user consent.

---

## Product Roadmap

- **v1.0 (Current)**: Local-first React + TypeScript PWA + Capacitor 8 Android (`playStore` & `demo` Play-Protect-safe flavors) + iOS (`PrivacyInfo.xcprivacy` + Shortcuts automation), 5-layer format-resilient alert engine (SMS + UPI Push + Email HTML `.eml` + Hinglish + self-learning trainer + `rule-pack.json`), **MyUPI 34-app launcher & bulk portal importer**, Renewal Calendar with mobile dots, 1-click Dispute Letter Generator.
- **v1.1**: Publish Android `playStore` `.aab` to Google Play Internal Testing (unlocks live background `MandateNotificationListener`) & archive iOS `.ipa` via Xcode.
- **v1.2**: Encrypted local-only backup (Web Crypto AES-GCM) & optional on-device screenshot OCR importer for MyUPI/SIHUB screenshots.
- **v1.3**: RBI **Account Aggregator (Sahamati)** consent-based auto-sync for complete bank statement + eNACH history across Indian banks.
