package fr.dancekid;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.*;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Full-screen WebView around assets/, plus what the page cannot do alone: permissions, file picker, gallery, sharing. */
public final class Main extends Activity {
    private static final int PICK = 1, CAMERA = 2, STORAGE = 3;
    private WebView view;
    private ValueCallback<Uri[]> pending;
    private PermissionRequest asking;
    private Updater updater;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        view = new WebView(this);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        // Lets the page read its own songs, to mix them into the recorded clip. No remote content is ever loaded.
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setBlockNetworkLoads(true); // only Updater.java goes online, never the page that sees the camera
        view.addJavascriptInterface(new Gallery(), "Android");
        updater = new Updater(this, view);
        view.addJavascriptInterface(updater, "Update");
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(final PermissionRequest request) {
                if (!"file".equals(request.getOrigin().getScheme())) { request.deny(); return; }
                if (allowed(Manifest.permission.CAMERA)) grant(request);
                else { asking = request; requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA); }
            }
            @Override public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> result, FileChooserParams params) {
                if (pending != null) pending.onReceiveValue(null);
                pending = result;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*"), PICK);
                } catch (android.content.ActivityNotFoundException e) {
                    pending = null;
                    result.onReceiveValue(null);
                }
                return true;
            }
        });
        view.setKeepScreenOn(true);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams window = getWindow().getAttributes();
            window.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(window);
        }
        view.setSystemUiVisibility(5894);
        setContentView(view);
        view.loadUrl("file:///android_asset/index.html");
    }

    private boolean allowed(String permission) { return checkSelfPermission(permission) == 0; }
    private void grant(PermissionRequest request) { request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != CAMERA || asking == null) return;
        if (allowed(Manifest.permission.CAMERA)) grant(asking); else asking.deny();
        asking = null;
    }
    @Override public void onActivityResult(int request, int status, Intent data) {
        super.onActivityResult(request, status, data);
        if (request == PICK && pending != null) {
            pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(status, data));
            pending = null;
        }
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && view != null) view.setSystemUiVisibility(5894);
    }
    @Override public void onBackPressed() {
        view.evaluateJavascript("onBack()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) finish(); }
        });
    }
    @Override protected void onResume() {
        super.onResume();
        updater.onResume();
    }
    @Override protected void onDestroy() {
        updater.close();
        if (view != null) view.destroy();
        super.onDestroy();
    }

    /** Copies a clip to Movies/DanceKid, piece by piece. Called by Recorder.save in camera.js. */
    private final class Gallery {
        private OutputStream out;
        private Uri uri;
        private File file;
        private String type;

        @JavascriptInterface public boolean begin(String name, String mime) {
            type = mime; uri = null; file = null;
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/DanceKid");
                    values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    uri = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values);
                    out = getContentResolver().openOutputStream(uri);
                } else {
                    if (!allowed(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
                        requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, STORAGE);
                        return false; // the child taps again once the permission is given
                    }
                    File folder = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES), "DanceKid");
                    folder.mkdirs();
                    file = new File(folder, new File(name).getName());
                    out = new FileOutputStream(file);
                }
                return out != null;
            } catch (Exception e) { finish(false); return false; }
        }
        @JavascriptInterface public boolean append(String data) {
            try { out.write(Base64.decode(data, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean finish(boolean keep) {
            boolean done = keep;
            try { if (out != null) out.close(); } catch (Exception e) { done = false; }
            out = null;
            if (uri != null) {
                if (done) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    done = getContentResolver().update(uri, values, null, null) > 0;
                } else { getContentResolver().delete(uri, null, null); uri = null; }
            } else if (file != null) {
                if (done) android.media.MediaScannerConnection.scanFile(Main.this, new String[]{file.getPath()}, new String[]{type}, null);
                else file.delete();
            } else done = false;
            return done;
        }
        @JavascriptInterface public boolean canShare() { return uri != null; }
        @JavascriptInterface public void share() {
            if (uri == null) return;
            final Intent send = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(new Runnable() { @Override public void run() { startActivity(Intent.createChooser(send, "Partager la vidéo")); } });
        }
    }
}
