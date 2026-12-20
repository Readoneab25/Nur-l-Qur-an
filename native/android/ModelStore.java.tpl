package __PACKAGE__;

import android.content.Context;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

/** Downloads a model into app-private storage, checks every file's SHA-256, and installs it atomically. */
final class ModelStore {
    interface Progress { void onProgress(long received, long total); }
    static class ModelException extends Exception { final String code; ModelException(String code, String msg) { super(msg); this.code = code; } }

    private final File root;
    volatile boolean cancelled = false;

    ModelStore(Context c) { root = new File(c.getFilesDir(), "models"); }

    File dir(String id) { return new File(root, safe(id)); }
    private static String safe(String id) { return id.replaceAll("[^A-Za-z0-9._-]", "_"); }

    /** The installed model's folder, or null. A model is only "installed" if the marker file is present. */
    File installed(String id) { File d = dir(id); return new File(d, ".ok").exists() ? d : null; }

    void delete(String id) { deleteTree(dir(id)); deleteTree(new File(root, safe(id) + ".part")); }
    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles(); if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    /** Only HTTPS from known hosts: the manifest comes from our own site, but never trust it blindly. */
    private static void checkUrl(String u) throws ModelException {
        try {
            URL url = new URL(u);
            String h = url.getHost().toLowerCase();
            boolean ok = url.getProtocol().equals("https") && (h.equals("huggingface.co") || h.endsWith(".huggingface.co") || h.equals("github.com") || h.endsWith(".githubusercontent.com") || h.endsWith(".hf.co"));
            if (!ok) throw new ModelException("bad_url", "Model host not allowed: " + h);
        } catch (ModelException e) { throw e; } catch (Exception e) { throw new ModelException("bad_url", "Bad model URL"); }
    }

    /** manifest: { id, files:[{name,url,sha256,size}] }. Resumes partial files. Throws ModelException with a stable code. */
    void install(JSONObject manifest, boolean allowMobile, boolean onMobile, Progress p) throws Exception {
        cancelled = false;
        String id = manifest.getString("id");
        JSONArray files = manifest.getJSONArray("files");
        if (onMobile && !allowMobile) throw new ModelException("mobile_data", "Wi-Fi needed (mobile data not allowed)");
        long total = 0; for (int i = 0; i < files.length(); i++) total += files.getJSONObject(i).optLong("size", 0);
        File part = new File(root, safe(id) + ".part");
        if (!part.exists() && !part.mkdirs()) throw new ModelException("storage", "Cannot create folder");
        if (part.getUsableSpace() < total + 5_000_000L) throw new ModelException("storage", "Not enough free space");
        long done = 0;
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            String name = f.getString("name"); if (name.contains("/") || name.contains("..")) throw new ModelException("bad_manifest", "Bad file name");
            String want = f.optString("sha256", "").toLowerCase();
            if (want.length() != 64) throw new ModelException("no_hash", "Model file has no pinned checksum, refusing to install");
            File out = new File(part, name);
            if (out.exists() && sha256(out).equals(want)) { done += out.length(); if (p != null) p.onProgress(done, total); continue; }
            checkUrl(f.getString("url"));
            download(f.getString("url"), out, done, total, p);
            if (cancelled) throw new ModelException("cancelled", "Cancelled");
            String got = sha256(out);
            if (!got.equals(want)) { out.delete(); throw new ModelException("hash_mismatch", name + " failed its checksum"); }
            done += out.length();
        }
        File ok = new File(part, ".ok");
        if (!ok.createNewFile() && !ok.exists()) throw new ModelException("storage", "Cannot finish install");
        File dst = dir(id);
        deleteTree(dst);
        if (!part.renameTo(dst)) throw new ModelException("storage", "Cannot move model into place");
    }

    private void download(String url, File out, long base, long total, Progress p) throws Exception {
        long have = out.exists() ? out.length() : 0;
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(true);
        if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
        int code = c.getResponseCode();
        if (code == 200 && have > 0) { have = 0; }                          // server ignored Range: start over
        else if (code != 200 && code != 206) throw new ModelException("http", "HTTP " + code);
        // redirects can leave the allowed hosts; verify the final URL too
        checkUrl(c.getURL().toString());
        try (InputStream in = c.getInputStream(); RandomAccessFile raf = new RandomAccessFile(out, "rw")) {
            raf.seek(have); if (have == 0) raf.setLength(0);
            byte[] buf = new byte[32768]; int n; long got = have; long last = 0;
            while ((n = in.read(buf)) > 0) {
                if (cancelled) return;
                raf.write(buf, 0, n); got += n;
                long now = System.currentTimeMillis();
                if (p != null && now - last > 250) { p.onProgress(base + got, total); last = now; }
            }
            if (p != null) p.onProgress(base + got, total);
        }
    }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) md.update(b, 0, n); }
        StringBuilder s = new StringBuilder(); for (byte x : md.digest()) s.append(String.format("%02x", x)); return s.toString();
    }
}
