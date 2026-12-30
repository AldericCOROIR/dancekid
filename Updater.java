package fr.dancekid;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/**
 * Updates from GitHub Releases, after the one of Metamorph Survivor: reads latest.json, downloads the APK it names,
 * checks its SHA-256 and hands it to the Android installer, where the user confirms.
 * This is the only code of the app that uses the network. States go to assets/update.js, exposed to it as window.Update.
 */
public final class Updater {
    private static final String LATEST = "https://github.com/AldericCOROIR/dancekid/releases/latest/download/latest.json";
    private static final String PAGE = "https://github.com/AldericCOROIR/dancekid/releases/latest";
    private static final long INSTALLER_TIMEOUT_MS = 12000;
    private static volatile Updater current;

    private final Activity activity;
    private final WebView web;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile JSONObject latest;
    private volatile int session = -1;
    private boolean busy;
    private boolean waitingForPermission;
    private Intent confirmation;

    Updater(Activity activity, WebView web) { this.activity = activity; this.web = web; current = this; }
    void close() { if (current == this) current = null; main.removeCallbacksAndMessages(null); worker.shutdownNow(); }
    void onResume() {
        if (!waitingForPermission) return;
        waitingForPermission = false;
        if (canInstall()) install(); else emit("permission", -1);
    }

    @JavascriptInterface public String version() { PackageInfo info = info(); return info == null ? "?" : info.versionName; }

    @JavascriptInterface public synchronized void check() {
        if (busy) return;
        busy = true;
        emit("checking", -1);
        worker.execute(new Runnable() { @Override public void run() {
            try {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                fetch(new URL(LATEST), out, false);
                JSONObject found = new JSONObject(out.toString("UTF-8"));
                latest = found.getInt("versionCode") > info().versionCode ? found : null;
                // Android only installs over the current copy when both carry the same key. Otherwise the browser fetches the APK.
                emit(latest == null ? "current" : found.optString("cert").equals(certificate()) ? "available" : "download", -1);
            } catch (Exception e) { emit("offline", -1); } finally { release(); }
        }});
    }

    @JavascriptInterface public synchronized void install() {
        if (busy || latest == null) return;
        if (!canInstall()) {
            waitingForPermission = true;
            emit("permission", -1);
            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName())));
            return;
        }
        busy = true;
        final JSONObject target = latest;
        worker.execute(new Runnable() { @Override public void run() {
            File apk = new File(activity.getCacheDir(), "update.apk");
            try {
                emit("downloading", 0);
                try (OutputStream out = new FileOutputStream(apk)) { fetch(new URL(new URL(LATEST), target.getString("apk")), out, true); }
                if (!sha256(apk).equals(target.getString("sha256").toLowerCase(Locale.ROOT))) throw new IOException("checksum");
                emit("installing", 100);
                commit(apk);
            } catch (Exception e) { emit("failed", -1); } finally { apk.delete(); release(); }
        }});
    }

    /** Opens the installer from the visible activity, on an explicit tap. */
    @JavascriptInterface public void confirm() {
        main.post(new Runnable() { @Override public void run() {
            if (confirmation == null || session < 0) return;
            try { activity.startActivity(new Intent(confirmation)); } catch (RuntimeException ignored) { }
            emit("reopen", 100);
        }});
    }
    @JavascriptInterface public void openPage() {
        main.post(new Runnable() { @Override public void run() {
            String target = PAGE;
            try { if (latest != null) target = new URL(new URL(LATEST), latest.getString("apk")).toString(); } catch (Exception ignored) { }
            try { activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(target))); } catch (RuntimeException ignored) { }
        }});
    }

    private synchronized void release() { busy = false; }
    private boolean canInstall() { return Build.VERSION.SDK_INT < 26 || activity.getPackageManager().canRequestPackageInstalls(); }
    /** SHA-256 of the key that signed this copy. */
    @SuppressWarnings("deprecation")
    private String certificate() {
        try {
            String name = activity.getPackageName();
            android.content.pm.Signature[] keys = Build.VERSION.SDK_INT >= 28
                ? activity.getPackageManager().getPackageInfo(name, android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES).signingInfo.getApkContentsSigners()
                : activity.getPackageManager().getPackageInfo(name, android.content.pm.PackageManager.GET_SIGNATURES).signatures;
            return hex(MessageDigest.getInstance("SHA-256").digest(keys[0].toByteArray()));
        } catch (Exception e) { return "?"; }
    }
    private PackageInfo info() {
        try { return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0); } catch (Exception e) { return null; }
    }

    private void commit(File apk) throws IOException {
        final PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(activity.getPackageName());
        params.setSize(apk.length());
        final int id = installer.createSession(params);
        try (PackageInstaller.Session open = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = open.openWrite("base.apk", 0, apk.length())) {
                copy(in, out, -1);
                open.fsync(out);
            }
            Intent status = new Intent(activity, Status.class).putExtra("session", id);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            session = id;
            open.commit(PendingIntent.getBroadcast(activity, id, status, flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            session = -1;
            try { installer.abandonSession(id); } catch (RuntimeException ignored) { }
            throw e;
        }
        main.postDelayed(new Runnable() { @Override public void run() {
            if (session != id || confirmation != null) return;
            session = -1;
            try { installer.abandonSession(id); } catch (RuntimeException ignored) { }
            emit("available", -1);
        }}, INSTALLER_TIMEOUT_MS);
    }

    /** Answer of the Android installer, declared in the manifest and not exported. */
    public static final class Status extends BroadcastReceiver {
        @SuppressWarnings("deprecation")
        @Override public void onReceive(Context context, Intent intent) {
            Updater updater = current;
            if (updater == null || updater.session < 0 || intent.getIntExtra("session", -1) != updater.session) return;
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            updater.confirmation = status == PackageInstaller.STATUS_PENDING_USER_ACTION ? (Intent) intent.getParcelableExtra(Intent.EXTRA_INTENT) : null;
            if (updater.confirmation != null) { updater.emit("confirm", 100); return; }
            updater.session = -1;
            // A conflict means that the installed copy was signed with another key: it has to be removed once
            updater.emit(status == PackageInstaller.STATUS_SUCCESS ? "installed" : status == PackageInstaller.STATUS_FAILURE_CONFLICT || status == PackageInstaller.STATUS_FAILURE_INCOMPATIBLE ? "conflict" : "available", -1);
        }
    }

    private void fetch(URL url, OutputStream out, boolean progress) throws IOException {
        if (!"https".equals(url.getProtocol())) throw new IOException("https");
        HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
        try {
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(30000);
            connection.setUseCaches(false);
            if (connection.getResponseCode() != 200) throw new IOException("HTTP " + connection.getResponseCode());
            try (InputStream in = connection.getInputStream()) { copy(in, out, progress ? connection.getContentLengthLong() : -1); }
        } finally { connection.disconnect(); }
    }
    private void copy(InputStream in, OutputStream out, long total) throws IOException {
        byte[] buffer = new byte[65536];
        long done = 0;
        int shown = 0;
        for (int read; (read = in.read(buffer)) >= 0;) {
            out.write(buffer, 0, read);
            done += read;
            int percent = total > 0 ? (int) (done * 100 / total) : 0;
            if (percent >= shown + 2) { shown = percent; emit("downloading", percent); }
        }
    }
    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[65536];
        try (InputStream in = new FileInputStream(file)) { for (int read; (read = in.read(buffer)) >= 0;) digest.update(buffer, 0, read); }
        return hex(digest.digest());
    }
    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder();
        for (byte b : bytes) text.append(String.format(Locale.ROOT, "%02x", b));
        return text.toString();
    }

    private void emit(String state, int progress) {
        final JSONObject detail = new JSONObject();
        try {
            detail.put("state", state).put("progress", progress);
            JSONObject target = latest;
            if (target != null) detail.put("version", target.optString("versionName"));
        } catch (org.json.JSONException ignored) { }
        main.post(new Runnable() { @Override public void run() {
            if (current == Updater.this) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('app-update',{detail:" + detail + "}))", null);
        }});
    }
}
