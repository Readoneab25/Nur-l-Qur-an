package __PACKAGE__;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private static final String APP_URL = "__APP_URL__";
    private SharedPreferences sp;

    private void crumb(String s) {
        try {
            String old = sp.getString("crumbs", "");
            String line = new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(new java.util.Date()) + " " + s + "\n";
            String all = old + line;
            if (all.length() > 3000) all = all.substring(all.length() - 3000);
            sp.edit().putString("crumbs", all).commit();
        } catch (Throwable ignored) { }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        sp = getSharedPreferences("nur_crash", MODE_PRIVATE);
        /* Remember any Java crash so CrashGate can show it at the next launch. */
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try { sp.edit().putString("trace", Log.getStackTraceString(e)).commit(); } catch (Throwable ignored) { }
            if (previous != null) previous.uncaughtException(t, e);
        });
        /* After the web view's renderer has died once, the page runs in "safe graphics" mode (no blur, no glass effects). */
        try {
            if (!APP_URL.isEmpty() && sp.getBoolean("safe", false)) {
                CookieManager.getInstance().setCookie(APP_URL, "nur_safe=1; Max-Age=31536000; Path=/; Secure");
            }
        } catch (Throwable ignored) { }
        registerPlugin(NurFocusPlugin.class);
        crumb("onCreate" + (sp.getBoolean("safe", false) ? " (safe graphics)" : ""));
        super.onCreate(savedInstanceState);

        getBridge().addWebViewListener(new WebViewListener() {
            @Override public void onPageStarted(WebView w) { crumb("page started"); }
            @Override public void onPageCommitVisible(WebView w, String url) { crumb("page visible"); }
            @Override public void onPageLoaded(WebView w) { crumb("page loaded"); }
            @Override public void onReceivedError(WebView w) { crumb("page error"); }
            @Override public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) {
                final String why = "renderer gone: crashed=" + d.didCrash() + ", priority=" + d.rendererPriorityAtExit();
                crumb(why);
                runOnUiThread(() -> {
                    if (!sp.getBoolean("safe", false)) {
                        sp.edit().putBoolean("safe", true).commit();
                        Toast.makeText(MainActivity.this, why + ". Restarting with safe graphics.", Toast.LENGTH_LONG).show();
                        recreate();
                    } else {
                        sp.edit().putString("trace", "The web view stopped again even with safe graphics.\n" + why).commit();
                        startActivity(new Intent(MainActivity.this, CrashGate.class));
                        finish();
                    }
                });
                return true; /* handled: do not let Android kill the whole app */
            }
        });
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_RUNNING_LOW) crumb("trim memory level " + level);
    }
}
