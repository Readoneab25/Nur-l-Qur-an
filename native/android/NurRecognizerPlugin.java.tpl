package __PACKAGE__;

import android.Manifest;
import android.app.ActivityManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.List;
import org.json.JSONObject;

/** Offline Quran recognition: model download/verification and the always-on microphone engine. */
@CapacitorPlugin(name = "NurRecognizer")
public class NurRecognizerPlugin extends Plugin {
    private ModelStore store;
    private QuranAsrEngine engine;
    private volatile boolean downloading = false;

    @Override public void load() { store = new ModelStore(getContext()); }

    private static JSArray words(List<AsrWord> l) {
        JSArray a = new JSArray();
        for (AsrWord w : l) {
            JSObject o = new JSObject();
            o.put("w", w.text); o.put("s", Math.round(w.start * 1000f)); o.put("e", Math.round(w.end * 1000f));
            a.put(o);
        }
        return a;
    }

    @PluginMethod
    public void getEngineStatus(PluginCall call) {
        Context c = getContext();
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi);
        String id = call.getString("id", "");
        String abi = Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "";
        JSObject r = new JSObject();
        r.put("abi", abi);
        r.put("supported", abi.equals("arm64-v8a"));      // the app ships the 64-bit native library only
        r.put("ramMb", mi.totalMem / (1024 * 1024));
        r.put("installed", id != null && !id.isEmpty() && store.installed(id) != null);
        r.put("running", engine != null && engine.isRunning());
        r.put("downloading", downloading);
        call.resolve(r);
    }

    @PluginMethod
    public void downloadModel(final PluginCall call) {
        if (downloading) { call.reject("busy"); return; }
        final JSObject m = call.getObject("manifest");
        if (m == null) { call.reject("no_manifest"); return; }
        final boolean allowMobile = call.getBoolean("allowMobile", false);
        downloading = true;
        new Thread(() -> {
            try {
                ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
                boolean metered = cm != null && cm.isActiveNetworkMetered();
                store.install(new JSONObject(m.toString()), allowMobile, metered, (got, total) -> {
                    JSObject e = new JSObject(); e.put("received", got); e.put("total", total); notifyListeners("downloadProgress", e);
                });
                call.resolve();
            } catch (ModelStore.ModelException e) { call.reject(e.getMessage(), e.code);
            } catch (Exception e) { call.reject(String.valueOf(e.getMessage()), "download_failed");
            } finally { downloading = false; }
        }, "NurModelDownload").start();
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) { if (store != null) store.cancelled = true; call.resolve(); }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        if (engine != null && engine.isRunning()) { call.reject("running"); return; }
        store.delete(call.getString("id", "")); call.resolve();
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getContext().checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { call.reject("permission", "permission"); return; }
        File dir = store.installed(call.getString("id", ""));
        if (dir == null) { call.reject("not_installed", "not_installed"); return; }
        if (engine != null && engine.isRunning()) { call.resolve(); return; }
        engine = new QuranAsrEngine(dir, new QuranAsrEngine.Listener() {
            @Override public void onWords(List<AsrWord> now, List<AsrWord> pending, boolean flushed) {
                JSObject o = new JSObject(); o.put("committed", words(now)); o.put("pending", words(pending)); o.put("flushed", flushed);
                notifyListeners("words", o);
            }
            @Override public void onLevel(float level) { JSObject o = new JSObject(); o.put("value", (double) level); notifyListeners("level", o); }
            @Override public void onState(String state, String reason) { JSObject o = new JSObject(); o.put("state", state); o.put("reason", reason); notifyListeners("state", o); }
        });
        engine.start();
        call.resolve();
    }

    @PluginMethod public void stop(PluginCall call) { if (engine != null) engine.stop(); call.resolve(); }
    @PluginMethod public void pause(PluginCall call) { if (engine != null) engine.setPaused(true); call.resolve(); }
    @PluginMethod public void resume(PluginCall call) { if (engine != null) engine.setPaused(false); call.resolve(); }

    @PluginMethod
    public void getDebug(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", engine != null && engine.isRunning());
        r.put("lastDecodeMs", engine == null ? 0 : engine.lastDecodeMs);
        r.put("decodes", engine == null ? 0 : engine.decodes);
        Runtime rt = Runtime.getRuntime(); r.put("javaHeapMb", (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024));
        call.resolve(r);
    }

    @Override protected void handleOnDestroy() { if (engine != null) engine.stop(); super.handleOnDestroy(); }
}
