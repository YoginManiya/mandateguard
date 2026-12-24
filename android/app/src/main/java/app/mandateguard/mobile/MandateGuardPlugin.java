package app.mandateguard.mobile;

import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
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

    private boolean isListenerServiceDeclared() {
        try {
            ComponentName cn = new ComponentName(getContext(), MandateNotificationListener.class);
            getContext().getPackageManager().getServiceInfo(cn, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        boolean declared = isListenerServiceDeclared();
        boolean enabled = false;
        if (declared) {
            Set<String> enabledPkgs = NotificationManagerCompat.getEnabledListenerPackages(getContext());
            enabled = enabledPkgs.contains(getContext().getPackageName());
        }
        JSObject ret = new JSObject();
        ret.put("hasNotificationListener", declared);
        ret.put("notificationListenerEnabled", enabled);
        ret.put("appId", getContext().getPackageName());
        call.resolve(ret);
    }

    @PluginMethod
    public void getNotificationAccessStatus(PluginCall call) {
        if (!isListenerServiceDeclared()) {
            JSObject ret = new JSObject();
            ret.put("enabled", false);
            call.resolve(ret);
            return;
        }
        Set<String> enabled = NotificationManagerCompat.getEnabledListenerPackages(getContext());
        boolean isEnabled = enabled.contains(getContext().getPackageName());
        JSObject ret = new JSObject();
        ret.put("enabled", isEnabled);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        if (!isListenerServiceDeclared()) {
            call.reject("Demo-safe build does not include NotificationListenerService.");
            return;
        }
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
    public void launchAppOrUrl(PluginCall call) {
        String packageName = call.getString("packageName", "");
        String fallbackUrl = call.getString("fallbackUrl", "");
        PackageManager pm = getContext().getPackageManager();
        boolean launchedApp = false;

        try {
            if (!TextUtils.isEmpty(packageName)) {
                Intent launchIntent = pm.getLaunchIntentForPackage(packageName);
                if (launchIntent != null) {
                    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(launchIntent);
                    launchedApp = true;
                }
            }
            if (!launchedApp && !TextUtils.isEmpty(fallbackUrl)) {
                Intent viewIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl));
                viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(viewIntent);
            } else if (!launchedApp && !TextUtils.isEmpty(packageName)) {
                Intent storeIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + packageName));
                storeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(storeIntent);
            }
            JSObject ret = new JSObject();
            ret.put("opened", launchedApp ? "app" : "url");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(TextUtils.isEmpty(e.getMessage()) ? "Unable to open target app or link" : e.getMessage());
        }
    }

    @PluginMethod
    public void drainPendingAlerts(PluginCall call) {
        if (!isListenerServiceDeclared()) {
            JSObject ret = new JSObject();
            ret.put("alerts", new JSArray());
            call.resolve(ret);
            return;
        }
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
