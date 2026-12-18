package __PACKAGE__;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Keeps the list of upcoming prayers and sets one exact alarm per prayer (works with the app closed and after a reboot). */
public class AdhanScheduler {
    static final String PREFS = "nur_adhan";
    static final String ACTION_ALARM = "__PACKAGE__.ADHAN_ALARM";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static void save(Context c, String itemsJson) { prefs(c).edit().putString("items", itemsJson).apply(); }

    static PendingIntent alarmIntent(Context c, int id, JSONObject it, int flags) {
        Intent i = new Intent(c, AdhanReceiver.class).setAction(ACTION_ALARM);
        if (it != null) {
            i.putExtra("name", it.optString("name"));
            i.putExtra("time", it.optString("time"));
            i.putExtra("label", it.optString("label"));
            i.putExtra("sound", it.optBoolean("sound", true));
        }
        return PendingIntent.getBroadcast(c, id, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void cancelAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        String ids = prefs(c).getString("ids", "");
        for (String s : ids.split(",")) {
            if (s.isEmpty()) continue;
            try {
                PendingIntent pi = alarmIntent(c, Integer.parseInt(s), null, PendingIntent.FLAG_NO_CREATE);
                if (pi != null) { am.cancel(pi); pi.cancel(); }
            } catch (Exception ignored) { }
        }
        prefs(c).edit().putString("ids", "").apply();
    }

    /** (Re)schedule everything saved. Safe to call any time. */
    static void schedule(Context c) {
        try {
            cancelAll(c);
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            JSONArray arr = new JSONArray(prefs(c).getString("items", "[]"));
            long now = System.currentTimeMillis();
            StringBuilder ids = new StringBuilder();
            boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
            Intent open = new Intent(c, MainActivity.class);
            PendingIntent show = PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            for (int k = 0; k < arr.length(); k++) {
                JSONObject it = arr.getJSONObject(k);
                long at = it.optLong("at");
                int id = it.optInt("id");
                if (at <= now + 1000) continue;
                PendingIntent pi = alarmIntent(c, id, it, PendingIntent.FLAG_UPDATE_CURRENT);
                if (exact) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pi);
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                ids.append(id).append(',');
            }
            prefs(c).edit().putString("ids", ids.toString()).apply();
        } catch (Exception ignored) { }
    }
}
