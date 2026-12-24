package app.mandateguard.mobile;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Google Play-compliant background reader for bank, UPI, and SMS notifications.
 * Stores strictly redacted AutoPay alerts in local SharedPreferences (zero cloud upload).
 */
public class MandateNotificationListener extends NotificationListenerService {
    public static final String PREFS_NAME = "mandateguard_local_queue";
    public static final String KEY_ALERTS = "pending_alerts_json";
    private static final int MAX_QUEUE = 100;

    private static final Set<String> ALLOWED_PACKAGES = new HashSet<>(Arrays.asList(
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.mms",
        "com.google.android.apps.nbu.paisa.user",
        "com.phonepe.app",
        "net.one97.paytm",
        "in.org.npci.upiapp"
    ));

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || !ALLOWED_PACKAGES.contains(sbn.getPackageName())) return;
        Notification notification = sbn.getNotification();
        if (notification == null) return;
        Bundle extras = notification.extras;
        if (extras == null) return;

        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);

        String sender = titleCs != null ? titleCs.toString() : "SMS";
        String body = bigTextCs != null ? bigTextCs.toString() : (textCs != null ? textCs.toString() : "");

        if (!PrivacyFilter.shouldProcess(sender, body)) return;

        String redacted = PrivacyFilter.redactSensitive(body);
        enqueueAlert(getApplicationContext(), sender, redacted, sbn.getPostTime());
    }

    public static synchronized void enqueueAlert(Context ctx, String sender, String body, long timestamp) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONArray queue = new JSONArray(prefs.getString(KEY_ALERTS, "[]"));
            JSONObject item = new JSONObject();
            item.put("sender", sender);
            item.put("body", body);
            item.put("timestamp", timestamp);
            queue.put(item);

            // Keep queue bounded
            JSONArray trimmed = new JSONArray();
            int start = Math.max(0, queue.length() - MAX_QUEUE);
            for (int i = start; i < queue.length(); i++) {
                trimmed.put(queue.getJSONObject(i));
            }
            prefs.edit().putString(KEY_ALERTS, trimmed.toString()).apply();
        } catch (Exception ignored) {
            // Never crash listener service
        }
    }

    public static synchronized JSONArray drainAlerts(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray queue = new JSONArray(prefs.getString(KEY_ALERTS, "[]"));
            prefs.edit().putString(KEY_ALERTS, "[]").apply();
            return queue;
        } catch (Exception ignored) {
            prefs.edit().putString(KEY_ALERTS, "[]").apply();
            return new JSONArray();
        }
    }
}
