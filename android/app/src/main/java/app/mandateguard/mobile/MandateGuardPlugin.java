package app.mandateguard.mobile;

import android.content.Intent;
import android.provider.Settings;
import android.text.TextUtils;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Set;
import org.json.JSONArray;

@CapacitorPlugin(name = "MandateGuardNative")
public class MandateGuardPlugin extends Plugin {

    @PluginMethod
    public void getNotificationAccessStatus(PluginCall call) {
        Set<String> enabled = NotificationManagerCompat.getEnabledListenerPackages(getContext());
        boolean isEnabled = enabled.contains(getContext().getPackageName());
        JSObject ret = new JSObject();
        ret.put("enabled", isEnabled);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            String msg = e.getMessage();
            call.reject(TextUtils.isEmpty(msg) ? "Could not open Notification Access settings" : msg);
        }
    }

    @PluginMethod
    public void drainPendingAlerts(PluginCall call) {
        JSONArray alerts = MandateNotificationListener.drainAlerts(getContext());
        JSArray jsArray = new JSArray();
        for (int i = 0; i < alerts.length(); i++) {
            jsArray.put(alerts.optJSONObject(i));
        }
        JSObject ret = new JSObject();
        ret.put("alerts", jsArray);
        call.resolve(ret);
    }
}
