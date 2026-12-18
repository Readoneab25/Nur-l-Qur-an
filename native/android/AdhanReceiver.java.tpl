package __PACKAGE__;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Fires at prayer time, even if the app is closed, and starts the adhan service. */
public class AdhanReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Intent svc = new Intent(context, AdhanService.class).setAction(AdhanService.ACTION_PLAY);
        if (intent.getExtras() != null) svc.putExtras(intent.getExtras());
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(svc); else context.startService(svc);
        } catch (Exception ignored) { }
    }
}
