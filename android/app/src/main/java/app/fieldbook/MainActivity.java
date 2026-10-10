package app.fieldbook;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.media.MediaRecorder;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://app.fieldbook.local";
    private static final int REQ_STARTUP = 1;
    private static final int REQ_WEB = 2;
    private static final int REQ_FILE = 3;
    private static final int REQ_PHOTO = 4;
    private static final int REQ_VIDEO = 5;
    private static final int REQ_PICK = 6;
    private static final int REQ_CAPTURE = 7;
    private static final int REQ_AUDIO = 8;
    private static final int REQ_CLIP = 9;
    private static final int REQ_RING = 10;
    private static final int REQ_NOTIFY = 11;

    private final GoogleSignIn googleSignIn = new GoogleSignIn(this);
    private WebView webView;
    private PermissionRequest pendingWeb;
    private ValueCallback<Uri[]> uploadCallback;
    private Uri cameraOutput;
    private File cameraFile;
    private boolean asked;
    private boolean requesting;
    private String pendingPickId;
    private boolean pendingPickList;
    private String pendingCaptureId;
    private MediaRecorder audioRecorder;
    private File audioFile;
    private String audioId;
    private String pendingClipId;
    private String pendingRingId;
    private Ringtone previewTone;
    private PendingAlarm pendingAlarm;
    private final Map<String, Picked> pickedFiles = new HashMap<>();
    private ByteArrayOutputStream saveBuffer;
    private String saveName = "fieldbook.bin";
    private String saveMime = "application/octet-stream";
    private boolean openAfterSave;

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
        webView.addJavascriptInterface(new FilesBridge(), "FieldbookAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null || "app.fieldbook.local".equals(uri.getHost())) return false;
                if (request.isForMainFrame() && ("http".equals(uri.getScheme()) || "https".equals(uri.getScheme()))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException ignored) {
                        /* no browser */
                    }
                    return true;
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                googleSignIn.restore(view);
                openNoteFromIntent(getIntent());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request.getUrl() == null || !ORIGIN.equals(request.getUrl().getScheme() + "://" + request.getUrl().getHost())) {
                    return null;
                }
                String path = request.getUrl().getPath();
                if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
                if (path.startsWith("/__picked/")) return servePicked(path.substring("/__picked/".length()));
                boolean navigate = request.isForMainFrame() && !path.contains(".");
                WebResourceResponse found = open(path, navigate);
                if (found != null) return found;
                if (navigate) return open("/index.html", false);
                return notFound();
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
            if (code == REQ_CAPTURE) failCapture();
            if (code == REQ_CLIP) failClip();
            if (code == REQ_AUDIO) failAudio();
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
        if (requestCode == REQ_NOTIFY) {
            if (!granted) Toast.makeText(this, "Notifications are off, so the meeting may not ring.", Toast.LENGTH_LONG).show();
            commitPendingAlarm();
        }
        if (pendingWeb != null && (requestCode == REQ_WEB || requestCode == REQ_STARTUP)) {
            if (granted) pendingWeb.grant(pendingWeb.getResources());
            else pendingWeb.deny();
            pendingWeb = null;
        }
        if (!granted) {
            if (requestCode == REQ_PHOTO || requestCode == REQ_VIDEO) receiveUpload(null);
            if (requestCode == REQ_CAPTURE) failCapture();
            if (requestCode == REQ_CLIP) failClip();
            if (requestCode == REQ_AUDIO) failAudio();
            return;
        }
        if (requestCode == REQ_PHOTO) launchPhoto();
        if (requestCode == REQ_VIDEO) launchVideo();
        if (requestCode == REQ_CAPTURE) launchCapture();
        if (requestCode == REQ_CLIP) launchClip();
        if (requestCode == REQ_AUDIO) launchAudio();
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
            return;
        }
        if (requestCode == REQ_PICK) {
            if (pendingPickList) finishPickMany(resultCode == RESULT_OK ? data : null);
            else finishPick(resultCode == RESULT_OK && data != null ? data.getData() : null);
            return;
        }
        if (requestCode == REQ_CAPTURE) {
            finishCapture(resultCode, data);
            return;
        }
        if (requestCode == REQ_CLIP) {
            String id = pendingClipId;
            pendingClipId = null;
            pendingPickId = id;
            finishPick(resultCode == RESULT_OK && data != null ? data.getData() : null);
            return;
        }
        if (requestCode == REQ_RING) finishRing(resultCode, data);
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
        boolean text = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("xml") || mime.contains("svg");
        String encoding = text ? "utf-8" : null;
        WebResourceResponse response = new WebResourceResponse(mime, encoding, stream);
        response.setStatusCodeAndReasonPhrase(200, "OK");
        Map<String, String> headers = new HashMap<>();
        headers.put("Content-Type", text ? mime + "; charset=utf-8" : mime);
        headers.put("Access-Control-Allow-Origin", ORIGIN);
        headers.put("Cache-Control", "no-cache");
        response.setResponseHeaders(headers);
        return response;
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

    private WebResourceResponse notFound() {
        WebResourceResponse response = new WebResourceResponse(
            "application/json",
            "utf-8",
            new ByteArrayInputStream("{\"ok\":false}".getBytes(StandardCharsets.UTF_8))
        );
        response.setStatusCodeAndReasonPhrase(404, "Not Found");
        return response;
    }

    private WebResourceResponse servePicked(String id) {
        Picked picked;
        synchronized (pickedFiles) {
            picked = pickedFiles.remove(id);
        }
        if (picked == null) return notFound();
        WebResourceResponse response = new WebResourceResponse(picked.mime, null, new ByteArrayInputStream(picked.bytes));
        response.setStatusCodeAndReasonPhrase(200, "OK");
        Map<String, String> headers = new HashMap<>();
        headers.put("Content-Type", picked.mime);
        headers.put("Access-Control-Allow-Origin", ORIGIN);
        headers.put("Cache-Control", "no-cache");
        response.setResponseHeaders(headers);
        return response;
    }

    private void startPick(String id, String mime, boolean multiple, boolean asList) {
        pendingPickId = id;
        pendingPickList = asList;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mime == null || mime.trim().isEmpty() ? "*/*" : mime);
        if (multiple) intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try {
            startActivityForResult(intent, REQ_PICK);
        } catch (ActivityNotFoundException error) {
            pendingPickId = null;
            pendingPickList = false;
            if (asList) deliverMany(id, new JSONArray());
            else deliverPick(id, null, "", "");
        }
    }

    private void finishPickMany(Intent data) {
        final String id = pendingPickId;
        pendingPickId = null;
        pendingPickList = false;
        if (id == null) return;
        final List<Uri> uris = new ArrayList<>();
        if (data != null && data.getClipData() != null) {
            ClipData clip = data.getClipData();
            for (int i = 0; i < clip.getItemCount() && uris.size() < 20; i++) {
                Uri uri = clip.getItemAt(i).getUri();
                if (uri != null) uris.add(uri);
            }
        }
        if (uris.isEmpty() && data != null && data.getData() != null) uris.add(data.getData());
        if (uris.isEmpty()) {
            deliverMany(id, new JSONArray());
            return;
        }
        new Thread(() -> {
            JSONArray items = new JSONArray();
            for (int i = 0; i < uris.size(); i++) {
                Uri uri = uris.get(i);
                try {
                    getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } catch (SecurityException ignored) {
                    /* the result grant is enough to read once */
                }
                try {
                    byte[] bytes = readUri(uri);
                    String mime = getContentResolver().getType(uri);
                    if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                    String name = displayName(uri);
                    if (name == null || name.isEmpty() || "import".equals(name)) {
                        if (mime.startsWith("image/")) name = "photo.jpg";
                        else if (mime.startsWith("video/")) name = "video.mp4";
                        else name = "file";
                    }
                    String child = id + "-" + i;
                    synchronized (pickedFiles) {
                        pickedFiles.put(child, new Picked(bytes, mime));
                    }
                    JSONObject item = new JSONObject();
                    item.put("url", ORIGIN + "/__picked/" + child);
                    item.put("name", name);
                    item.put("mime", mime);
                    items.put(item);
                } catch (Exception ignored) {
                    /* skip a file the phone would not let us read */
                }
            }
            deliverMany(id, items);
        }).start();
    }

    private void startCapture(String id) {
        pendingCaptureId = id;
        if (!ensure(new String[] {Manifest.permission.CAMERA}, REQ_CAPTURE)) return;
        launchCapture();
    }

    private void failCapture() {
        String id = pendingCaptureId;
        pendingCaptureId = null;
        File file = cameraFile;
        cameraFile = null;
        if (file != null) file.delete();
        revokeCameraUri();
        if (id != null) deliverPick(id, null, "", "");
    }

    private void launchCapture() {
        try {
            File file = new File(getCacheDir(), "fieldbook-" + System.currentTimeMillis() + ".jpg");
            if (!file.exists() && !file.createNewFile()) {
                failCapture();
                return;
            }
            cameraFile = file;
            cameraOutput = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, cameraOutput);
            intent.setClipData(ClipData.newUri(getContentResolver(), "photo", cameraOutput));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            List<ResolveInfo> handlers = getPackageManager().queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY);
            for (ResolveInfo info : handlers) {
                if (info.activityInfo == null) continue;
                grantUriPermission(
                    info.activityInfo.packageName,
                    cameraOutput,
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION
                );
            }
            startActivityForResult(intent, REQ_CAPTURE);
        } catch (ActivityNotFoundException | IOException error) {
            failCapture();
        }
    }

    private void revokeCameraUri() {
        if (cameraOutput == null) return;
        try {
            revokeUriPermission(cameraOutput, Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (RuntimeException ignored) {
            /* already gone */
        }
        cameraOutput = null;
    }

    private void finishCapture(int resultCode, Intent data) {
        final String id = pendingCaptureId;
        pendingCaptureId = null;
        final File file = cameraFile;
        cameraFile = null;
        revokeCameraUri();
        if (id == null) return;
        if (resultCode != RESULT_OK) {
            if (file != null) file.delete();
            deliverPick(id, null, "", "");
            return;
        }
        final Uri fallback = data == null ? null : data.getData();
        final Bitmap thumb = data != null && data.getExtras() != null && data.getExtras().get("data") instanceof Bitmap
            ? (Bitmap) data.getExtras().get("data")
            : null;
        new Thread(() -> {
            try {
                byte[] bytes = null;
                String mime = "image/jpeg";
                String name = "photo.jpg";
                if (file != null && file.exists() && file.length() > 0) bytes = readFile(file);
                if ((bytes == null || bytes.length == 0) && fallback != null) {
                    bytes = readUri(fallback);
                    String typed = getContentResolver().getType(fallback);
                    if (typed != null && !typed.isEmpty()) mime = typed;
                    String named = displayName(fallback);
                    if (named != null && !named.isEmpty() && !"import".equals(named)) name = named;
                }
                if ((bytes == null || bytes.length == 0) && thumb != null) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    thumb.compress(Bitmap.CompressFormat.JPEG, 92, out);
                    bytes = out.toByteArray();
                }
                if (bytes == null || bytes.length == 0) {
                    deliverPick(id, null, "", "");
                    return;
                }
                synchronized (pickedFiles) {
                    pickedFiles.put(id, new Picked(bytes, mime));
                }
                deliverPick(id, ORIGIN + "/__picked/" + id, name, mime);
            } catch (Exception error) {
                deliverPick(id, null, "", "");
            } finally {
                if (file != null) file.delete();
            }
        }).start();
    }

    private void finishPick(Uri uri) {
        final String id = pendingPickId;
        pendingPickId = null;
        if (id == null) return;
        if (uri == null) {
            deliverPick(id, null, "", "");
            return;
        }
        final int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION;
        try {
            getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (SecurityException ignored) {
            /* temporary grant is enough */
        }
        new Thread(() -> {
            try {
                byte[] bytes = readUri(uri);
                String name = displayName(uri);
                String mime = getContentResolver().getType(uri);
                if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                synchronized (pickedFiles) {
                    pickedFiles.put(id, new Picked(bytes, mime));
                }
                deliverPick(id, ORIGIN + "/__picked/" + id, name, mime);
            } catch (IOException error) {
                deliverPick(id, null, "", "");
            }
        }).start();
    }

    private byte[] readFile(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            return readStream(in);
        }
    }

    private byte[] readUri(Uri uri) throws IOException {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IOException("empty");
            return readStream(in);
        }
    }

    private byte[] readStream(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0;
        int n;
        while ((n = in.read(buf)) >= 0) {
            total += n;
            if (total > 40 * 1024 * 1024) throw new IOException("too large");
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private String displayName(Uri uri) {
        try (android.database.Cursor cursor = getContentResolver().query(uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                String name = cursor.getString(0);
                if (name != null && !name.isEmpty()) return name;
            }
        } catch (RuntimeException ignored) {
            /* fall through */
        }
        return "import";
    }

    private void beginAudio(String id) {
        if (audioRecorder != null) endAudio(audioId);
        audioId = id;
        boolean busy = requesting;
        if (ensure(new String[] {Manifest.permission.RECORD_AUDIO}, REQ_AUDIO)) {
            launchAudio();
            return;
        }
        if (busy) failAudio();
    }

    private void failAudio() {
        String id = audioId;
        audioId = null;
        releaseAudio();
        if (id != null) deliverAudioStarted(id, false);
    }

    private void releaseAudio() {
        MediaRecorder recorder = audioRecorder;
        audioRecorder = null;
        audioFile = null;
        if (recorder == null) return;
        try {
            recorder.release();
        } catch (RuntimeException ignored) {
            /* already released */
        }
    }

    private void launchAudio() {
        String id = audioId;
        if (id == null) return;
        File file = new File(getCacheDir(), "voice-" + System.currentTimeMillis() + ".m4a");
        MediaRecorder recorder = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
        try {
            if (!file.exists() && !file.createNewFile()) throw new IOException("no file");
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioEncodingBitRate(96000);
            recorder.setAudioSamplingRate(44100);
            recorder.setOutputFile(file.getAbsolutePath());
            recorder.prepare();
            recorder.start();
        } catch (Exception error) {
            try {
                recorder.release();
            } catch (RuntimeException ignored) {
                /* prepare failed before start */
            }
            file.delete();
            audioId = null;
            deliverAudioStarted(id, false);
            return;
        }
        audioRecorder = recorder;
        audioFile = file;
        deliverAudioStarted(id, true);
    }

    private void endAudio(String id) {
        MediaRecorder recorder = audioRecorder;
        File file = audioFile;
        String active = audioId;
        audioRecorder = null;
        audioFile = null;
        audioId = null;
        if (recorder == null || file == null || active == null || id == null || !active.equals(id)) {
            if (recorder != null) {
                try {
                    recorder.release();
                } catch (RuntimeException ignored) {
                    /* already stopped */
                }
            }
            if (id != null) deliverAudioStopped(id, null, "", "");
            return;
        }
        try {
            recorder.stop();
        } catch (RuntimeException error) {
            try {
                recorder.release();
            } catch (RuntimeException ignored) {
                /* stop failed */
            }
            file.delete();
            deliverAudioStopped(id, null, "", "");
            return;
        }
        recorder.release();
        final String token = id;
        new Thread(() -> {
            try {
                byte[] bytes = readFile(file);
                if (bytes.length == 0) {
                    deliverAudioStopped(token, null, "", "");
                    return;
                }
                synchronized (pickedFiles) {
                    pickedFiles.put(token, new Picked(bytes, "audio/mp4"));
                }
                deliverAudioStopped(token, ORIGIN + "/__picked/" + token, "voice.m4a", "audio/mp4");
            } catch (IOException error) {
                deliverAudioStopped(token, null, "", "");
            } finally {
                file.delete();
            }
        }).start();
    }

    private void deliverAudioStarted(String id, boolean ok) {
        String js = "window.__fieldbookAudioStarted&&window.__fieldbookAudioStarted("
            + JSONObject.quote(id) + "," + (ok ? "true" : "false") + ")";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private void deliverAudioStopped(String id, String url, String name, String mime) {
        String js = "window.__fieldbookAudioStopped&&window.__fieldbookAudioStopped("
            + JSONObject.quote(id) + ","
            + (url == null ? "null" : JSONObject.quote(url)) + ","
            + JSONObject.quote(name == null ? "" : name) + ","
            + JSONObject.quote(mime == null ? "" : mime) + ")";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private void startClip(String id) {
        pendingClipId = id;
        boolean busy = requesting;
        if (ensure(new String[] {Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, REQ_CLIP)) {
            launchClip();
            return;
        }
        if (busy) failClip();
    }

    private void failClip() {
        String id = pendingClipId;
        pendingClipId = null;
        if (id != null) deliverPick(id, null, "", "");
    }

    private void launchClip() {
        try {
            Intent intent = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_DURATION_LIMIT, 60);
            intent.putExtra(MediaStore.EXTRA_VIDEO_QUALITY, 1);
            startActivityForResult(intent, REQ_CLIP);
        } catch (ActivityNotFoundException error) {
            failClip();
        }
    }

    private void deliverMany(String id, JSONArray items) {
        String js = "window.__fieldbookPickedMany&&window.__fieldbookPickedMany("
            + JSONObject.quote(id) + ","
            + JSONObject.quote(items.toString()) + ")";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private void deliverPick(String id, String url, String name, String mime) {
        String js = "window.__fieldbookPicked&&window.__fieldbookPicked("
            + JSONObject.quote(id) + ","
            + (url == null ? "null" : JSONObject.quote(url)) + ","
            + JSONObject.quote(name) + ","
            + JSONObject.quote(mime) + ")";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private void publishSave(String name, String mime, byte[] data) {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues values = new ContentValues();
            values.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 1);
            Uri uri = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) throw new IOException("no stream");
                    out.write(data);
                } catch (IOException error) {
                    Toast.makeText(this, "Could not save " + name, Toast.LENGTH_LONG).show();
                    return;
                }
                values.clear();
                values.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(uri, values, null, null);
                Toast.makeText(this, "Saved " + name + " to Downloads", Toast.LENGTH_LONG).show();
                return;
            }
        }
        Toast.makeText(this, "Could not save " + name, Toast.LENGTH_LONG).show();
    }

    private void publishOpen(String name, String mime, byte[] data) {
        String type = mime;
        if ((type == null || type.isEmpty() || "application/octet-stream".equals(type)) && name.toLowerCase().endsWith(".pdf")) {
            type = "application/pdf";
        }
        if (type == null || type.isEmpty()) type = "application/octet-stream";
        File dir = new File(getCacheDir(), "opens");
        if (!dir.isDirectory() && !dir.mkdirs()) {
            Toast.makeText(this, "Could not open " + name, Toast.LENGTH_LONG).show();
            return;
        }
        File file = new File(dir, System.currentTimeMillis() + "-" + safeName(name));
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data);
        } catch (IOException error) {
            Toast.makeText(this, "Could not open " + name, Toast.LENGTH_LONG).show();
            return;
        }
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
        Intent view = new Intent(Intent.ACTION_VIEW);
        view.setDataAndType(uri, type);
        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        List<ResolveInfo> handlers = getPackageManager().queryIntentActivities(view, PackageManager.MATCH_DEFAULT_ONLY);
        for (ResolveInfo info : handlers) {
            grantUriPermission(info.activityInfo.packageName, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }
        try {
            Intent chooser = Intent.createChooser(view, "Open");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(chooser);
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "No app can open " + name, Toast.LENGTH_LONG).show();
        }
    }

    private static String safeName(String name) {
        String cleaned = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|]", " ").trim();
        if (cleaned.isEmpty()) return "fieldbook.bin";
        return cleaned.length() > 80 ? cleaned.substring(0, 80) : cleaned;
    }

    private final class FilesBridge {
        @JavascriptInterface
        public void beginSave(String name, String mime) {
            synchronized (MainActivity.this) {
                openAfterSave = false;
                saveName = safeName(name);
                saveMime = mime == null || mime.isEmpty() ? "application/octet-stream" : mime;
                saveBuffer = new ByteArrayOutputStream();
            }
        }

        @JavascriptInterface
        public void beginOpen(String name, String mime) {
            synchronized (MainActivity.this) {
                openAfterSave = true;
                saveName = safeName(name);
                saveMime = mime == null || mime.isEmpty() ? "application/octet-stream" : mime;
                saveBuffer = new ByteArrayOutputStream();
            }
        }

        @JavascriptInterface
        public void appendSave(String base64) {
            if (base64 == null || base64.isEmpty()) return;
            byte[] chunk = Base64.decode(base64, Base64.DEFAULT);
            synchronized (MainActivity.this) {
                if (saveBuffer != null) saveBuffer.write(chunk, 0, chunk.length);
            }
        }

        @JavascriptInterface
        public void finishSave() {
            final byte[] data;
            final String name;
            final String mime;
            final boolean open;
            synchronized (MainActivity.this) {
                data = saveBuffer == null ? new byte[0] : saveBuffer.toByteArray();
                name = saveName;
                mime = saveMime;
                open = openAfterSave;
                saveBuffer = null;
                openAfterSave = false;
            }
            runOnUiThread(() -> {
                if (open) publishOpen(name, mime, data);
                else publishSave(name, mime, data);
            });
        }

        @JavascriptInterface
        public void pick(String accept, String id) {
            runOnUiThread(() -> startPick(id, "*/*", false, false));
        }

        @JavascriptInterface
        public void pickMany(String accept, String id, boolean multiple) {
            String type = accept == null || accept.trim().isEmpty() ? "*/*" : accept.trim();
            runOnUiThread(() -> startPick(id, type, multiple, true));
        }

        @JavascriptInterface
        public void capturePhoto(String id) {
            runOnUiThread(() -> startCapture(id));
        }

        @JavascriptInterface
        public void captureVideo(String id) {
            runOnUiThread(() -> startClip(id));
        }

        @JavascriptInterface
        public void startAudio(String id) {
            runOnUiThread(() -> beginAudio(id));
        }

        @JavascriptInterface
        public void stopAudio(String id) {
            runOnUiThread(() -> endAudio(id));
        }

        @JavascriptInterface
        public void scheduleReminder(String id, String title, String body, String whenMs, String sound, String uri) {
            runOnUiThread(() -> armReminder(id, title, body, whenMs, sound, uri));
        }

        @JavascriptInterface
        public void cancelReminder(String id) {
            runOnUiThread(() -> Reminders.cancel(MainActivity.this, id));
        }

        @JavascriptInterface
        public void pickRingtone(String id, String currentUri) {
            runOnUiThread(() -> beginRing(id, currentUri));
        }

        @JavascriptInterface
        public void previewTone(String sound, String uri) {
            runOnUiThread(() -> playTone(sound, uri));
        }

        @JavascriptInterface
        public void stopTone() {
            runOnUiThread(() -> stopPreview());
        }

        @JavascriptInterface
        public void startGoogleSignIn() {
            googleSignIn.start(webView);
        }

        @JavascriptInterface
        public void signOutGoogle() {
            googleSignIn.signOut();
        }

        @JavascriptInterface
        public String pullNotes() {
            return googleSignIn.pull();
        }

        @JavascriptInterface
        public void pushNotes(String json) {
            googleSignIn.push(json);
        }
    }

    private static final class Picked {
        final byte[] bytes;
        final String mime;

        Picked(byte[] bytes, String mime) {
            this.bytes = bytes;
            this.mime = mime;
        }
    }

    @Override
    protected void onDestroy() {
        releaseAudio();
        stopPreview();
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openNoteFromIntent(intent);
    }

    private void openNoteFromIntent(Intent intent) {
        if (intent == null || webView == null) return;
        String id = intent.getStringExtra("noteId");
        if (id == null || id.isEmpty()) return;
        webView.evaluateJavascript("window.__fieldbookOpenNote&&window.__fieldbookOpenNote(" + JSONObject.quote(id) + ")", null);
    }

    private void armReminder(String id, String title, String body, String whenMs, String sound, String uri) {
        long when;
        try {
            when = Long.parseLong(whenMs == null ? "" : whenMs.trim());
        } catch (NumberFormatException error) {
            return;
        }
        PendingAlarm next = new PendingAlarm();
        next.id = id;
        next.title = title;
        next.body = body;
        next.when = when;
        next.sound = sound == null || sound.isEmpty() ? "soothe" : sound;
        next.uri = uri == null ? "" : uri;
        pendingAlarm = next;
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            if (!requesting) {
                requesting = true;
                asked = true;
                requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
                return;
            }
        }
        commitPendingAlarm();
    }

    private void commitPendingAlarm() {
        PendingAlarm alarm = pendingAlarm;
        pendingAlarm = null;
        if (alarm == null || alarm.id == null || alarm.id.isEmpty()) return;
        Reminders.schedule(this, alarm.id, alarm.title, alarm.body, alarm.when, alarm.sound, alarm.uri);
        Reminders.askExactOnce(this);
    }

    private void beginRing(String id, String currentUri) {
        if (id == null || id.isEmpty()) return;
        if (requesting) {
            deliverRing(id, "", "");
            return;
        }
        pendingRingId = id;
        Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Meeting sound");
        if (currentUri != null && !currentUri.isEmpty()) intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(currentUri));
        else intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION));
        try {
            startActivityForResult(intent, REQ_RING);
        } catch (ActivityNotFoundException error) {
            pendingRingId = null;
            deliverRing(id, "", "");
        }
    }

    private void finishRing(int resultCode, Intent data) {
        String id = pendingRingId;
        pendingRingId = null;
        if (id == null) return;
        if (resultCode != RESULT_OK || data == null) {
            deliverRing(id, "", "");
            return;
        }
        Uri picked;
        if (Build.VERSION.SDK_INT >= 33) picked = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri.class);
        else picked = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        if (picked == null) {
            deliverRing(id, "", "");
            return;
        }
        try {
            getContentResolver().takePersistableUriPermission(picked, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (SecurityException ignored) {
            /* a copied file does not need it */
        }
        String stored = Reminders.storeTone(this, picked);
        String name = "Chosen sound";
        try {
            Ringtone tone = RingtoneManager.getRingtone(this, picked);
            if (tone != null) {
                String title = tone.getTitle(this);
                if (title != null && !title.trim().isEmpty()) name = title.trim();
            }
        } catch (RuntimeException ignored) {
            name = "Chosen sound";
        }
        deliverRing(id, stored.isEmpty() ? picked.toString() : stored, name);
    }

    private void deliverRing(String id, String uri, String name) {
        if (webView == null) return;
        String js = "window.__fieldbookRingtone&&window.__fieldbookRingtone("
            + JSONObject.quote(id) + ","
            + JSONObject.quote(uri == null ? "" : uri) + ","
            + JSONObject.quote(name == null ? "" : name) + ")";
        webView.evaluateJavascript(js, null);
    }

    private void playTone(String sound, String uri) {
        stopPreview();
        Uri toneUri = Reminders.toneUri(this, sound, uri);
        if (toneUri == null) return;
        try {
            Ringtone tone = RingtoneManager.getRingtone(this, toneUri);
            if (tone == null) return;
            tone.setAudioAttributes(new android.media.AudioAttributes.Builder()
                .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
            tone.play();
            previewTone = tone;
        } catch (RuntimeException ignored) {
            previewTone = null;
        }
    }

    private void stopPreview() {
        if (previewTone == null) return;
        try {
            previewTone.stop();
        } catch (RuntimeException ignored) {
            /* already stopped */
        }
        previewTone = null;
    }

    private static final class PendingAlarm {
        String id;
        String title;
        String body;
        long when;
        String sound;
        String uri;
    }

    @Override
    public void onBackPressed() {
        if (googleSignIn.consumeBack()) return;
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
