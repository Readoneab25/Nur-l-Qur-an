package __PACKAGE__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;

/** Foreground service that owns the media notification and MediaSession. The audio itself keeps playing in the web page. */
public class MediaService extends Service {
    static final String ACTION_UPDATE = "__PACKAGE__.MEDIA_UPDATE";
    static final String ACTION_CLEAR = "__PACKAGE__.MEDIA_CLEAR";
    static final String ACTION_PREV = "__PACKAGE__.MEDIA_PREV";
    static final String ACTION_TOGGLE = "__PACKAGE__.MEDIA_TOGGLE";
    static final String ACTION_NEXT = "__PACKAGE__.MEDIA_NEXT";
    static final String CHANNEL = "nur_media";
    static final int NOTIF_ID = 4102;

    private MediaSession session;
    private boolean playing = false;
    private String title = "", artist = "";

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION_CLEAR.equals(action)) {
            /* if Android started us as a foreground service, answer it before shutting down */
            try { ensureChannelAndPlaceholder(); } catch (Exception ignored) { }
            teardown(); return START_NOT_STICKY;
        }
        if (ACTION_PREV.equals(action)) { NurMediaPlugin.emit("previous", 0); return START_NOT_STICKY; }
        if (ACTION_NEXT.equals(action)) { NurMediaPlugin.emit("next", 0); return START_NOT_STICKY; }
        if (ACTION_TOGGLE.equals(action)) { NurMediaPlugin.emit(playing ? "pause" : "play", 0); return START_NOT_STICKY; }
        if (intent == null) { teardown(); return START_NOT_STICKY; }

        title = intent.getStringExtra("title"); if (title == null) title = "";
        artist = intent.getStringExtra("artist"); if (artist == null) artist = "";
        playing = intent.getBooleanExtra("playing", false);
        long pos = intent.getLongExtra("position", 0L), dur = intent.getLongExtra("duration", 0L);

        createChannel();
        ensureSession();
        session.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, dur > 0 ? dur : -1L).build());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos, playing ? 1f : 0f).build());
        session.setActive(true);

        Notification n = build();
        /* Android requires startForeground() right after startForegroundService(), whatever the player state is.
           Skipping it when paused made Android kill the app 5 seconds later. */
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTIF_ID, n);
        if (!playing) {
            stopForeground(Service.STOP_FOREGROUND_DETACH);   // paused: keep the notification, but let the user swipe it away
            ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(NOTIF_ID, n);
        }
        return START_NOT_STICKY;
    }

    private void ensureChannelAndPlaceholder() {
        createChannel();
        Notification n = new Notification.Builder(this, CHANNEL).setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("Nur-l-Qur'an").build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(NOTIF_ID, n);
    }

    private void ensureSession() {
        if (session != null) return;
        session = new MediaSession(this, "NurQuran");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { NurMediaPlugin.emit("play", 0); }
            @Override public void onPause() { NurMediaPlugin.emit("pause", 0); }
            @Override public void onSkipToNext() { NurMediaPlugin.emit("next", 0); }
            @Override public void onSkipToPrevious() { NurMediaPlugin.emit("previous", 0); }
            @Override public void onSeekTo(long pos) { NurMediaPlugin.emit("seek", pos); }
        });
    }

    private void createChannel() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Now playing", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Playback controls for recitations");
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private PendingIntent act(String action, int code) {
        return PendingIntent.getService(this, code, new Intent(this, MediaService.class).setAction(action), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification build() {
        PendingIntent open = PendingIntent.getActivity(this, 21, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(title.isEmpty() ? "Nur-l-Qur'an" : title)
                .setContentText(artist)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setContentIntent(open)
                .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_previous, "Previous", act(ACTION_PREV, 31)).build())
                .addAction(new Notification.Action.Builder(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pause" : "Play", act(ACTION_TOGGLE, 32)).build())
                .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_next, "Next", act(ACTION_NEXT, 33)).build())
                .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        return b.build();
    }

    private void teardown() {
        try { if (session != null) { session.setActive(false); session.release(); } } catch (Exception ignored) { }
        session = null; playing = false;
        stopForeground(true);
        stopSelf();
    }

    @Override public void onDestroy() {
        try { if (session != null) session.release(); } catch (Exception ignored) { }
        super.onDestroy();
    }
}
