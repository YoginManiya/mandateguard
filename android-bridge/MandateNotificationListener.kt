package com.mandateguard.bridge

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Google Play-friendly edition.
 * Reads ONLY incoming SMS / UPI / Bank notifications locally to detect AutoPay mandates
 * without requesting restricted READ_SMS permissions.
 */
class MandateNotificationListener : NotificationListenerService() {

    private val allowedPackages = setOf(
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.mms",
        "com.google.android.apps.nbu.paisa.user", // Google Pay
        "com.phonepe.app",
        "net.one97.paytm",
        "in.org.npci.upiapp" // BHIM
    )

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName !in allowedPackages) return
        val extras = sbn.notification.extras ?: return

        val sender = extras.getString(Notification.EXTRA_TITLE).orEmpty()
        val body = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
            ?: return

        if (!PrivacyFilter.shouldProcess(sender, body)) return

        val redacted = PrivacyFilter.redactSensitive(body)
        LocalMandateEventBus.emit(
            sender = sender,
            body = redacted,
            timestamp = sbn.postTime,
            source = "notification_listener"
        )
    }
}

object LocalMandateEventBus {
    var listener: ((sender: String, body: String, timestamp: Long, source: String) -> Unit)? = null

    fun emit(sender: String, body: String, timestamp: Long, source: String) {
        listener?.invoke(sender, body, timestamp, source)
    }
}
