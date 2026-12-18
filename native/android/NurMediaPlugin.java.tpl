package __PACKAGE__;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Shows "Now playing" with play/pause/next/previous in the notification shade and on the lock screen. */
@CapacitorPlugin(name = "NurMedia")
public class NurMediaPlugin extends Plugin {
    static NurMediaPlugin instance;

    @Override public void load() { instance = this; }

    /** Called by the media notification/session when the user taps a control. */
    static void emit(String action, long positionMs) {
        if (instance == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        o.put("position", positionMs);
        instance.notifyListeners("action", o);
    }

    @PluginMethod
    public void setNowPlaying(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(c, MediaService.class).setAction(MediaService.ACTION_UPDATE)
                .putExtra("title", call.getString("title", ""))
                .putExtra("artist", call.getString("artist", ""))
                .putExtra("playing", call.getBoolean("playing", false))
                .putExtra("position", call.getLong("position", 0L))
                .putExtra("duration", call.getLong("duration", 0L));
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context c = getContext();
        try { c.startService(new Intent(c, MediaService.class).setAction(MediaService.ACTION_CLEAR)); } catch (Exception ignored) { }
        call.resolve();
    }
}
