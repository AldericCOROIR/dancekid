package fr.dancekid;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;

public final class Main extends Activity {
    private ValueCallback<Uri[]> pending;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView view = new WebView(this);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setMediaPlaybackRequiresUserGesture(false);
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                if ("file".equals(request.getOrigin().getScheme())) {
                    request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                } else request.deny();
            }
            @Override public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> result,
                                                       FileChooserParams params) {
                if (pending != null) pending.onReceiveValue(null);
                pending = result;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("audio/*"), 1);
                } catch (android.content.ActivityNotFoundException e) {
                    pending = null;
                    result.onReceiveValue(null);
                }
                return true;
            }
        });
        view.setKeepScreenOn(true);
        view.setSystemUiVisibility(5894);
        setContentView(view);
        view.loadUrl("file:///android_asset/index.html");
        if (checkSelfPermission(android.Manifest.permission.CAMERA) != 0)
            requestPermissions(new String[]{android.Manifest.permission.CAMERA}, 1);
    }
    @Override public void onActivityResult(int request, int status, Intent data) {
        super.onActivityResult(request, status, data);
        if (request == 1 && pending != null) {
            pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(status, data));
            pending = null;
        }
    }
}
