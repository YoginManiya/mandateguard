package com.mandateguard.bridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/**
 * Offline / Sideload Edition only.
 * Receives bank & UPI AutoPay SMS locally without any INTERNET permission in the manifest.
 */
class SmsReceiver(
    private val onEvent: (sender: String, body: String, timestamp: Long) -> Unit = { _, _, _ -> }
) : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        // Group multi-part SMS by originating address
        val grouped = messages.groupBy { it.originatingAddress.orEmpty() }
        for ((sender, parts) in grouped) {
            val fullBody = parts.joinToString("") { it.messageBody.orEmpty() }
            if (!PrivacyFilter.shouldProcess(sender, fullBody)) continue

            val redacted = PrivacyFilter.redactSensitive(fullBody)
            val timestamp = parts.firstOrNull()?.timestampMillis ?: System.currentTimeMillis()
            onEvent(sender, redacted, timestamp)
        }
    }
}
