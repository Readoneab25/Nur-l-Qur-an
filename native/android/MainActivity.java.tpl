package __PACKAGE__;

import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        /* Remember any crash so CrashGate can show it at the next launch. */
        final SharedPreferences sp = getSharedPreferences("nur_crash", MODE_PRIVATE);
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try { sp.edit().putString("trace", Log.getStackTraceString(e)).commit(); } catch (Throwable ignored) { }
            if (previous != null) previous.uncaughtException(t, e);
        });
        registerPlugin(NurFocusPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
