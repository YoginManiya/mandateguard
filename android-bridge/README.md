# Android Native SMS & Notification Bridge

Reference Kotlin implementation for connecting **MandateGuard** to real-time Android SMS & bank notifications **100% on-device** with zero cloud uploads.

## Two Distribution Modes (Google Play Compliant)

1. **Play Store Edition (`NotificationListenerService`)**
   - Avoids restricted `READ_SMS` permission review issues on Google Play.
   - Listens only to bank/UPI/SMS app notifications locally and immediately discards OTPs and promotional messages in memory.
2. **Offline / Sideload Edition (`BroadcastReceiver` for `SMS_RECEIVED`)**
   - Reads raw bank SMS directly via `SmsReceiver.kt`.
   - Shipped with **NO `android.permission.INTERNET`** in the release manifest — making it provably impossible for SMS data to leave the phone.

## Files

- [`PrivacyFilter.kt`](./PrivacyFilter.kt) — Drops OTPs/spam and masks sensitive numbers *before* passing text to the WebView / Capacitor bridge.
- [`SmsReceiver.kt`](./SmsReceiver.kt) — Offline-edition `BroadcastReceiver` for `android.provider.Telephony.SMS_RECEIVED`.
- [`MandateNotificationListener.kt`](./MandateNotificationListener.kt) — Play Store-friendly `NotificationListenerService`.
- [`AndroidManifest.snippet.xml`](./AndroidManifest.snippet.xml) — Manifest declarations for both flavors.

## Bridge Contract (Android → Web App)

Both services emit a JSON payload directly into the local MandateGuard parser (`window.mandateGuardIngest(payload)`):

```json
{
  "sender": "AD-HDFCBK",
  "body": "Pre-Debit Notification: Rs.1950.00 will be debited via UPI AutoPay towards GOOGLE...",
  "timestamp": 1766534400000,
  "source": "notification_listener"
}
```
