package __PACKAGE__;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.List;

/**
 * Launcher screen. If the app died last time (Java crash, native crash, out of memory, or being killed),
 * show why, so it can be copied and sent, instead of silently closing again.
 */
public class CrashGate extends Activity {
    private SharedPreferences sp;
    private long newestExit = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        sp = getSharedPreferences("nur_crash", MODE_PRIVATE);
        String trace = sp.getString("trace", null);
        String exits = exitReport();
        if (trace == null && exits == null) { openApp(); return; }

        final StringBuilder rb = new StringBuilder();
        rb.append("Nur-l-Qur'an crash report\n");
        rb.append("Android ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append("), ")
          .append(Build.MANUFACTURER).append(" ").append(Build.MODEL).append("\n");
        rb.append("WebView: ").append(webViewInfo()).append("\n");
        try { PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0); rb.append("App: ").append(pi.versionName).append(" (").append(pi.getLongVersionCode()).append(")\n"); } catch (Throwable ignored) { }
        if (exits != null) rb.append("\nHow the app last stopped:\n").append(exits).append("\n");
        if (trace != null) rb.append("\nJava crash:\n").append(trace);
        String crumbs = sp.getString("crumbs", null);
        if (crumbs != null) rb.append("\nWhat the app did (latest last):\n").append(crumbs);
        final String report = rb.toString();

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(32, 64, 32, 32);
        TextView title = new TextView(this);
        title.setText("The app stopped unexpectedly last time");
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
        open.setOnClickListener(v -> { markSeen(); openApp(); });
        root.addView(title); root.addView(sv, grow); root.addView(copy); root.addView(open);
        setContentView(root);
    }

    private void markSeen() {
        SharedPreferences.Editor e = sp.edit().remove("trace").remove("crumbs");
        if (newestExit > 0) e.putLong("seen_exit_ts", newestExit);
        e.apply();
    }

    /** Android 11+: ask the system why earlier runs ended. Catches native crashes, out-of-memory kills, ANRs. */
    private String exitReport() {
        if (Build.VERSION.SDK_INT < 30) return null;
        try {
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            List<ApplicationExitInfo> list = am.getHistoricalProcessExitReasons(getPackageName(), 0, 6);
            long seen = sp.getLong("seen_exit_ts", 0);
            StringBuilder sb = new StringBuilder();
            boolean bad = false;
            for (ApplicationExitInfo i : list) {
                if (i.getTimestamp() <= seen) continue;
                int r = i.getReason();
                newestExit = Math.max(newestExit, i.getTimestamp());
                boolean b = r == ApplicationExitInfo.REASON_CRASH || r == ApplicationExitInfo.REASON_CRASH_NATIVE
                        || r == ApplicationExitInfo.REASON_ANR || r == ApplicationExitInfo.REASON_LOW_MEMORY
                        || r == ApplicationExitInfo.REASON_INITIALIZATION_FAILURE || r == ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE
                        || r == ApplicationExitInfo.REASON_SIGNALED;
                bad |= b;
                sb.append("- ").append(reasonName(r)).append(" (status ").append(i.getStatus()).append(")");
                if (i.getDescription() != null) sb.append(": ").append(i.getDescription());
                sb.append("\n");
            }
            if (!bad) { if (newestExit > 0) sp.edit().putLong("seen_exit_ts", newestExit).apply(); return null; }
            return sb.toString();
        } catch (Throwable t) { return null; }
    }

    private static String reasonName(int r) {
        switch (r) {
            case ApplicationExitInfo.REASON_CRASH: return "CRASH (Java)";
            case ApplicationExitInfo.REASON_CRASH_NATIVE: return "CRASH_NATIVE";
            case ApplicationExitInfo.REASON_ANR: return "ANR (app not responding)";
            case ApplicationExitInfo.REASON_LOW_MEMORY: return "LOW_MEMORY";
            case ApplicationExitInfo.REASON_SIGNALED: return "SIGNALED (killed)";
            case ApplicationExitInfo.REASON_INITIALIZATION_FAILURE: return "INITIALIZATION_FAILURE";
            case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE: return "EXCESSIVE_RESOURCE_USAGE";
            case ApplicationExitInfo.REASON_USER_REQUESTED: return "USER_REQUESTED";
            case ApplicationExitInfo.REASON_USER_STOPPED: return "USER_STOPPED";
            case ApplicationExitInfo.REASON_EXIT_SELF: return "EXIT_SELF";
            default: return "reason " + r;
        }
    }

    private String webViewInfo() {
        try {
            PackageInfo p = WebView.getCurrentWebViewPackage();
            return p == null ? "none installed" : p.packageName + " " + p.versionName;
        } catch (Throwable t) { return "unknown"; }
    }

    private void openApp() {
        startActivity(new Intent(this, MainActivity.class));
        finish();
    }
}
