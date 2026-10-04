package app.fieldbook;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://app.fieldbook.local";
    private static final int REQ_STARTUP = 1;
    private static final int REQ_WEB = 2;
    private static final int REQ_FILE = 3;
    private static final int REQ_PHOTO = 4;
    private static final int REQ_VIDEO = 5;

    private WebView webView;
    private PermissionRequest pendingWeb;
    private ValueCallback<Uri[]> uploadCallback;
    private Uri cameraOutput;
    private boolean asked;
    private boolean requesting;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request.getUrl() == null || !ORIGIN.equals(request.getUrl().getScheme() + "://" + request.getUrl().getHost())) {
                    return null;
                }
                String path = request.getUrl().getPath();
                if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
                boolean navigate = request.isForMainFrame() && !path.contains(".");
                return open(path, navigate);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> handleWebPermission(request));
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (request == pendingWeb) pendingWeb = null;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                receiveUpload(null);
                uploadCallback = callback;
                boolean capture = params.isCaptureEnabled();
                StringBuilder accepted = new StringBuilder();
                if (params.getAcceptTypes() != null) {
                    for (String type : params.getAcceptTypes()) accepted.append(type).append(' ');
                }
                String accept = accepted.toString().toLowerCase();
                boolean image = accept.contains("image");
                boolean video = accept.contains("video");
                if (capture && image && !video) {
                    if (!ensure(new String[] {Manifest.permission.CAMERA}, REQ_PHOTO)) return true;
                    launchPhoto();
                    return true;
                }
                if (capture && video) {
                    if (!ensure(new String[] {Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, REQ_VIDEO)) return true;
                    launchVideo();
                    return true;
                }
                try {
                    Intent intent = params.createIntent();
                    if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    startActivityForResult(intent, REQ_FILE);
                } catch (ActivityNotFoundException error) {
                    receiveUpload(null);
                }
                return true;
            }
        });
        webView.loadUrl(ORIGIN + "/");
        ensure(new String[] {Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, REQ_STARTUP);
    }

    private void handleWebPermission(PermissionRequest request) {
        Uri origin = request.getOrigin();
        if (origin == null || !"app.fieldbook.local".equals(origin.getHost())) {
            request.deny();
            return;
        }
        pendingWeb = request;
        List<String> needed = new ArrayList<>();
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) needed.add(Manifest.permission.RECORD_AUDIO);
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) needed.add(Manifest.permission.CAMERA);
        }
        if (needed.isEmpty() || ensure(needed.toArray(new String[0]), REQ_WEB)) {
            request.grant(request.getResources());
            pendingWeb = null;
        }
    }

    private boolean ensure(String[] permissions, int code) {
        List<String> missing = new ArrayList<>();
        for (String permission : permissions) {
            if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) missing.add(permission);
        }
        if (missing.isEmpty()) return true;
        if (requesting) return false;
        boolean blocked = asked;
        for (String permission : missing) {
            if (shouldShowRequestPermissionRationale(permission)) blocked = false;
        }
        if (blocked && code != REQ_STARTUP) {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getPackageName(), null));
            startActivity(intent);
            if (code == REQ_WEB && pendingWeb != null) {
                pendingWeb.deny();
                pendingWeb = null;
            }
            if (code == REQ_PHOTO || code == REQ_VIDEO) receiveUpload(null);
            return false;
        }
        asked = true;
        requesting = true;
        requestPermissions(missing.toArray(new String[0]), code);
        return false;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        requesting = false;
        boolean granted = results.length > 0;
        for (int result : results) granted = granted && result == PackageManager.PERMISSION_GRANTED;
        if (pendingWeb != null && (requestCode == REQ_WEB || requestCode == REQ_STARTUP)) {
            if (granted) pendingWeb.grant(pendingWeb.getResources());
            else pendingWeb.deny();
            pendingWeb = null;
        }
        if (!granted) {
            if (requestCode == REQ_PHOTO || requestCode == REQ_VIDEO) receiveUpload(null);
            return;
        }
        if (requestCode == REQ_PHOTO) launchPhoto();
        if (requestCode == REQ_VIDEO) launchVideo();
    }

    private void launchPhoto() {
        try {
            File file = new File(getCacheDir(), "fieldbook-" + System.currentTimeMillis() + ".jpg");
            cameraOutput = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, cameraOutput);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(intent, REQ_PHOTO);
        } catch (ActivityNotFoundException error) {
            receiveUpload(null);
        }
    }

    private void launchVideo() {
        try {
            Intent intent = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_DURATION_LIMIT, 60);
            startActivityForResult(intent, REQ_VIDEO);
        } catch (ActivityNotFoundException error) {
            receiveUpload(null);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            receiveUpload(resultCode == RESULT_OK ? WebChromeClient.FileChooserParams.parseResult(resultCode, data) : null);
            return;
        }
        if (requestCode == REQ_PHOTO) {
            receiveUpload(resultCode == RESULT_OK && cameraOutput != null ? new Uri[] {cameraOutput} : null);
            return;
        }
        if (requestCode == REQ_VIDEO) {
            Uri uri = data == null ? null : data.getData();
            receiveUpload(resultCode == RESULT_OK && uri != null ? new Uri[] {uri} : null);
        }
    }

    private void receiveUpload(Uri[] uris) {
        if (uploadCallback == null) return;
        uploadCallback.onReceiveValue(uris);
        uploadCallback = null;
    }

    private WebResourceResponse open(String path, boolean navigateFallback) {
        String relative = path.startsWith("/") ? path.substring(1) : path;
        try {
            return response(relative);
        } catch (IOException first) {
            if (!navigateFallback) return null;
            try {
                return response("index.html");
            } catch (IOException second) {
                return null;
            }
        }
    }

    private WebResourceResponse response(String relative) throws IOException {
        InputStream stream = getAssets().open(relative);
        String mime = mime(relative);
        String encoding = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("xml") ? "utf-8" : null;
        return new WebResourceResponse(mime, encoding, stream);
    }

    private static String mime(String path) {
        String name = path.toLowerCase();
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js") || name.endsWith(".mjs")) return "text/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        if (name.endsWith(".webp")) return "image/webp";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".woff")) return "font/woff";
        if (name.endsWith(".json")) return "application/json";
        if (name.endsWith(".wasm")) return "application/wasm";
        if (name.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
