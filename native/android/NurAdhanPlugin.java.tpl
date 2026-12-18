package __PACKAGE__;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;

/** Prayer alarms that work with the app closed, plus a "permissions check" for everything the app needs. */
@CapacitorPlugin(name = "NurAdhan")
public class NurAdhanPlugin extends Plugin {

    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray items = call.getArray("items");
        if (items == null) { call.reject("items missing"); return; }
        AdhanScheduler.save(getContext(), items.toString());
        AdhanScheduler.schedule(getContext());
        call.resolve();
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        AdhanScheduler.save(getContext(), new JSONArray().toString());
        AdhanScheduler.cancelAll(getContext());
        call.resolve();
    }

    /** Download the chosen adhan recording into the app's own storage (no browser restrictions). */
    @PluginMethod
    public void setAdhanUrl(final PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || url.isEmpty()) { call.reject("url missing"); return; }
        final Context ctx = getContext();
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(true);
                if (c.getResponseCode() != 200) { call.reject("HTTP " + c.getResponseCode()); return; }
                File tmp = new File(ctx.getFilesDir(), "adhan.part");
                InputStream in = c.getInputStream();
                FileOutputStream out = new FileOutputStream(tmp);
                byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                out.close(); in.close();
                if (tmp.length() < 20000) { tmp.delete(); call.reject("file too small"); return; }
                File dst = new File(ctx.getFilesDir(), "adhan.mp3");
                if (dst.exists()) dst.delete();
                tmp.renameTo(dst);
                call.resolve();
            } catch (Exception e) { call.reject("download failed: " + e.getMessage()); }
        }).start();
    }

    /** Play the adhan now, exactly as it would at prayer time. */
    @PluginMethod
    public void test(PluginCall call) {
        Intent svc = new Intent(getContext(), AdhanService.class).setAction(AdhanService.ACTION_PLAY)
                .putExtra("name", call.getString("name", "Asr")).putExtra("time", call.getString("time", ""))
                .putExtra("label", call.getString("label", "Test")).putExtra("sound", true);
        try {
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(svc); else getContext().startService(svc);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        JSObject r = new JSObject();
        r.put("notifications", nm.areNotificationsEnabled());
        r.put("exactAlarm", Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms());
        r.put("fullScreen", Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent());
        r.put("dnd", nm.isNotificationPolicyAccessGranted());
        r.put("battery", pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("maker", Build.MANUFACTURER);
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context c = getContext();
        String type = call.getString("type", "app");
        String pkg = c.getPackageName();
        Uri uri = Uri.parse("package:" + pkg);
        Intent i;
        switch (type) {
            case "notifications": i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg); break;
            case "exactAlarm": i = Build.VERSION.SDK_INT >= 31 ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, uri) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri); break;
            case "fullScreen": i = Build.VERSION.SDK_INT >= 34 ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, uri) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri); break;
            case "dnd": i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS); break;
            case "battery": i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, uri); break;
            case "location": i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS); break;
            default: i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); call.resolve(); }
        catch (Exception e) {
            try { c.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve(); }
            catch (Exception e2) { call.reject("cannot open settings"); }
        }
    }
}
