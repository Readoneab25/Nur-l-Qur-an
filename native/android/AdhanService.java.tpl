package __PACKAGE__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import java.io.File;
import java.io.FileInputStream;

/** Plays the adhan in the foreground so it keeps going with the screen off or the app closed. */
public class AdhanService extends Service {
    static final String ACTION_PLAY = "__PACKAGE__.ADHAN_PLAY";
    static final String ACTION_STOP = "__PACKAGE__.ADHAN_STOP";
    static final String ACTION_STOPPED = "__PACKAGE__.ADHAN_STOPPED";
    static final String CHANNEL = "adhan_alarm_v2";
    static final int NOTIF_ID = 4101;

    private MediaPlayer player;
    private PowerManager.WakeLock wake;
    private AudioFocusRequest focus;

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) { finish(); return START_NOT_STICKY; }
        String name = intent != null ? intent.getStringExtra("name") : "Prayer";
        String time = intent != null ? intent.getStringExtra("time") : "";
        String label = intent != null ? intent.getStringExtra("label") : "";
        boolean sound = intent == null || intent.getBooleanExtra("sound", true);
        if (name == null || name.isEmpty()) name = "Prayer";

        createChannel();
        Notification n = buildNotification(name, time == null ? "" : time, label == null ? "" : label);
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTIF_ID, n);

        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nur:adhan");
            wake.acquire(6 * 60 * 1000L);
        } catch (Exception ignored) { }

        if (sound) startSound(); else stopSoon();
        return START_NOT_STICKY;
    }

    private void createChannel() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Prayer times (adhan)", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Call to prayer at each prayer time");
        ch.setSound(null, null);               // the service plays the adhan itself
        ch.enableVibration(true);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    private Notification buildNotification(String name, String time, String label) {
        Intent act = new Intent(this, AdhanActivity.class)
                .putExtra("name", name).putExtra("time", time).putExtra("label", label)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent full = PendingIntent.getActivity(this, 11, act, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Intent stop = new Intent(this, AdhanService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 12, stop, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("Time for " + name + (time.isEmpty() ? "" : " \u00B7 " + time))
                .setContentText(label.isEmpty() ? "Allahu akbar. Time to pray." : label)
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setContentIntent(full)
                .setFullScreenIntent(full, true)
                .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_pause, "Stop adhan", stopPi).build());
        return b.build();
    }

    private void startSound() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                    .setAudioAttributes(attrs).setOnAudioFocusChangeListener(c -> { }).build();
            am.requestAudioFocus(focus);

            player = new MediaPlayer();
            player.setAudioAttributes(attrs);
            File custom = new File(getFilesDir(), "adhan.mp3");
            int raw = getResources().getIdentifier("adhan", "raw", getPackageName());
            if (custom.exists() && custom.length() > 20000) {
                FileInputStream in = new FileInputStream(custom);
                player.setDataSource(in.getFD());
                in.close();
            } else if (raw != 0) {
                AssetFileDescriptor afd = getResources().openRawResourceFd(raw);
                player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
            } else {
                player.setDataSource(this, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM));
            }
            player.setOnCompletionListener(mp -> finish());
            player.setOnErrorListener((mp, what, extra) -> { finish(); return true; });
            player.prepare();
            player.start();
        } catch (Exception e) {
            stopSoon();
        }
    }

    private void stopSoon() { new android.os.Handler(getMainLooper()).postDelayed(this::finish, 8000); }

    private void finish() {
        try { if (player != null) { player.stop(); player.release(); } } catch (Exception ignored) { }
        player = null;
        try {
            if (focus != null) ((AudioManager) getSystemService(Context.AUDIO_SERVICE)).abandonAudioFocusRequest(focus);
        } catch (Exception ignored) { }
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception ignored) { }
        sendBroadcast(new Intent(ACTION_STOPPED).setPackage(getPackageName()));
        stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        try { if (player != null) player.release(); } catch (Exception ignored) { }
        super.onDestroy();
    }
}
