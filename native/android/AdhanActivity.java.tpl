package __PACKAGE__;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Full-screen call to prayer that appears over the lock screen, like other adhan apps. */
public class AdhanActivity extends Activity {
    private Button stopBtn;
    private TextView sub;
    private final BroadcastReceiver stopped = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (stopBtn != null) stopBtn.setText("Close");
            if (sub != null) sub.setText("The adhan has finished. May Allah accept your prayer.");
        }
    };

    private static String arabic(String n) {
        switch (n) {
            case "Fajr": return "\u0627\u0644\u0641\u062C\u0631";
            case "Dhuhr": return "\u0627\u0644\u0638\u0647\u0631";
            case "Asr": return "\u0627\u0644\u0639\u0635\u0631";
            case "Maghrib": return "\u0627\u0644\u0645\u063A\u0631\u0628";
            case "Isha": return "\u0627\u0644\u0639\u0634\u0627\u0621";
            default: return "\u0627\u0644\u0635\u0644\u0627\u0629";
        }
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color); t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        String name = getIntent().getStringExtra("name"); if (name == null) name = "Prayer";
        String time = getIntent().getStringExtra("time"); if (time == null) time = "";
        String label = getIntent().getStringExtra("label"); if (label == null) label = "";

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(64, 96, 64, 96);
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{Color.parseColor("#14141a"), Color.parseColor("#050507")});
        root.setBackground(bg);

        TextView eyebrow = text("TIME FOR PRAYER", 12, Color.parseColor("#8a8a96"), true);
        eyebrow.setLetterSpacing(0.2f);
        TextView ar = text(arabic(name), 56, Color.parseColor("#ffffff"), false);
        TextView en = text(name, 30, Color.parseColor("#ffffff"), true);
        TextView tm = text(time, 44, Color.parseColor("#ffffff"), true);
        tm.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        TextView lb = text(label, 14, Color.parseColor("#8a8a96"), false);
        sub = text("Hayya 'alas-salah. Come to prayer, come to success.", 16, Color.parseColor("#cfcfd6"), false);
        sub.setPadding(0, 48, 0, 72);

        stopBtn = new Button(this);
        stopBtn.setText("Stop adhan");
        stopBtn.setAllCaps(false);
        stopBtn.setTextSize(18);
        stopBtn.setTextColor(Color.BLACK);
        GradientDrawable pill = new GradientDrawable(); pill.setColor(Color.WHITE); pill.setCornerRadius(120f);
        stopBtn.setBackground(pill);
        stopBtn.setOnClickListener(v -> { startService(new Intent(this, AdhanService.class).setAction(AdhanService.ACTION_STOP)); finish(); });

        Button pray = new Button(this);
        pray.setText("Pray now");
        pray.setAllCaps(false);
        pray.setTextColor(Color.WHITE);
        GradientDrawable ring = new GradientDrawable(); ring.setColor(Color.TRANSPARENT); ring.setCornerRadius(120f); ring.setStroke(3, Color.parseColor("#55ffffff"));
        pray.setBackground(ring);
        pray.setOnClickListener(v -> { startService(new Intent(this, AdhanService.class).setAction(AdhanService.ACTION_STOP)); finish(); });

        root.addView(eyebrow); root.addView(ar); root.addView(en); root.addView(tm); root.addView(lb); root.addView(sub);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 160);
        lp.setMargins(0, 0, 0, 24);
        root.addView(stopBtn, lp);
        root.addView(pray, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 140));
        setContentView(root);

        IntentFilter f = new IntentFilter(AdhanService.ACTION_STOPPED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(stopped, f, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(stopped, f);
    }

    @Override protected void onDestroy() {
        try { unregisterReceiver(stopped); } catch (Exception ignored) { }
        super.onDestroy();
    }
}
