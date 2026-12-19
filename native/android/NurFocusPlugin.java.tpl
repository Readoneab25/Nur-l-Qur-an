package __PACKAGE__;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.provider.Settings;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Hifz focus: take audio focus (other apps pause), optionally silence interruptions, keep the screen on. */
@CapacitorPlugin(name = "NurFocus")
public class NurFocusPlugin extends Plugin {
    private AudioFocusRequest focusRequest;
    private int previousFilter = -1;
    private boolean active = false;
    private boolean beepMuted = false;

    @PluginMethod
    public void enter(PluginCall call) {
        Context ctx = getContext();
        boolean dndGranted = false;
        try {
            if (call.getBoolean("audioFocus", true)) {
                AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                        .setAudioAttributes(attrs)
                        .setOnAudioFocusChangeListener(change -> { })
                        .build();
                am.requestAudioFocus(focusRequest);
            }
            if (call.getBoolean("dnd", true)) {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm.isNotificationPolicyAccessGranted()) {
                    if (previousFilter < 0) previousFilter = nm.getCurrentInterruptionFilter();
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS);
                    dndGranted = true;
                }
            }
            if (call.getBoolean("muteBeep", true)) {
                /* Android's recogniser beeps every time it restarts; keep those quiet while you recite. */
                try {
                    AudioManager am2 = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                    am2.adjustStreamVolume(AudioManager.STREAM_NOTIFICATION, AudioManager.ADJUST_MUTE, 0);
                    am2.adjustStreamVolume(AudioManager.STREAM_SYSTEM, AudioManager.ADJUST_MUTE, 0);
                    beepMuted = true;
                } catch (Exception ignored) { }
            }
            if (call.getBoolean("keepScreenOn", true)) {
                getActivity().runOnUiThread(() -> getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON));
            }
            active = true;
        } catch (Exception e) {
            call.reject("Could not start focus mode: " + e.getMessage());
            return;
        }
        JSObject ret = new JSObject();
        ret.put("dnd", dndGranted);
        call.resolve(ret);
    }

    /** Notes from the web page (boot trace), shown on the crash screen if the web view dies. */
    @PluginMethod
    public void breadcrumb(PluginCall call) {
        try {
            android.content.SharedPreferences sp = getContext().getSharedPreferences("nur_crash", Context.MODE_PRIVATE);
            String all = sp.getString("crumbs", "") + call.getString("text", "") + "\n";
            if (all.length() > 6000) all = all.substring(all.length() - 6000);
            sp.edit().putString("crumbs", all).commit();
        } catch (Exception ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void exit(PluginCall call) {
        restore();
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openDndSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    private void restore() {
        try {
            Context ctx = getContext();
            if (focusRequest != null) {
                ((AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE)).abandonAudioFocusRequest(focusRequest);
                focusRequest = null;
            }
            if (beepMuted) {
                try {
                    AudioManager am2 = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                    am2.adjustStreamVolume(AudioManager.STREAM_NOTIFICATION, AudioManager.ADJUST_UNMUTE, 0);
                    am2.adjustStreamVolume(AudioManager.STREAM_SYSTEM, AudioManager.ADJUST_UNMUTE, 0);
                } catch (Exception ignored) { }
                beepMuted = false;
            }
            if (previousFilter >= 0) {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm.isNotificationPolicyAccessGranted()) nm.setInterruptionFilter(previousFilter);
                previousFilter = -1;
            }
            getActivity().runOnUiThread(() -> getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON));
        } catch (Exception ignored) { }
        active = false;
    }

    @Override
    protected void handleOnDestroy() {
        if (active) restore();
        super.handleOnDestroy();
    }
}
