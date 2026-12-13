package __PACKAGE__;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Launcher screen. If the app crashed last time, show the error (so it can be copied and sent) instead of looping. */
public class CrashGate extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        final SharedPreferences sp = getSharedPreferences("nur_crash", MODE_PRIVATE);
        final String trace = sp.getString("trace", null);
        if (trace == null) { openApp(); return; }

        final String report = "Nur-l-Qur'an crash report\nAndroid " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + "), "
                + Build.MANUFACTURER + " " + Build.MODEL + "\n\n" + trace;
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(32, 64, 32, 32);
        TextView title = new TextView(this);
        title.setText("The app crashed last time");
        title.setTextSize(20); title.setTypeface(Typeface.DEFAULT_BOLD);
        TextView body = new TextView(this);
        body.setText(report); body.setTextSize(11); body.setTypeface(Typeface.MONOSPACE); body.setTextIsSelectable(true);
        ScrollView sv = new ScrollView(this); sv.addView(body);
        LinearLayout.LayoutParams grow = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        Button copy = new Button(this); copy.setText("Copy report");
        copy.setOnClickListener(v -> {
            ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("crash", report));
            Toast.makeText(this, "Copied. Paste it to Claude.", Toast.LENGTH_SHORT).show();
        });
        Button open = new Button(this); open.setText("Try opening the app");
        open.setOnClickListener(v -> { sp.edit().remove("trace").apply(); openApp(); });
        root.addView(title); root.addView(sv, grow); root.addView(copy); root.addView(open);
        setContentView(root);
    }

    private void openApp() {
        startActivity(new Intent(this, MainActivity.class));
        finish();
    }
}
