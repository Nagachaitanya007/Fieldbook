package app.fieldbook;

import android.app.Dialog;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Message;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

/** Google sign-in for the installed app. The broker page runs in a Chrome-like WebView and the callback host is intercepted. */
final class GoogleSignIn {
    private static final String CLIENT_ID = "grok_preview";
    private static final String CLIENT_SECRET = "8bcdb7fc5a33874ad933ca568918d5790388a0795e44c4d1dea691f801b17ec5";
    private static final String REDIRECT = "https://oauth.grok-sandbox.com/api/auth/oauth2/callback/grok-google";
    private static final String AUTHORIZE = "https://auth.grok.me/api/auth/oauth2/authorize";
    private static final String TOKEN = "https://auth.grok.me/api/auth/oauth2/token";
    private static final String USERINFO = "https://auth.grok.me/api/auth/oauth2/userinfo";
    private static final String PREF = "fieldbook-google";
    private static final String CHROME_MOBILE =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.200 Mobile Safari/537.36";
    private static final String CHROME_DESKTOP =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.200 Safari/537.36";

    private final MainActivity activity;
    private Dialog dialog;
    private WebView googleView;
    private WebView host;
    private String expectedState = "";
    private String codeVerifier = "";
    private boolean desktopTried;
    private final AtomicBoolean settled = new AtomicBoolean(false);

    GoogleSignIn(MainActivity activity) {
        this.activity = activity;
    }

    void start(WebView hostView) {
        activity.runOnUiThread(() -> open(hostView));
    }

    boolean consumeBack() {
        if (dialog == null || !dialog.isShowing()) return false;
        dialog.cancel();
        return true;
    }

    void signOut() {
        activity.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().clear().apply();
    }

    String pull() {
        String sub = sub();
        if (sub.isEmpty()) return "";
        File file = packetFile(sub);
        if (!file.exists() || file.length() > 8_000_000) return "";
        try (InputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) >= 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException error) {
            return "";
        }
    }

    void push(String json) {
        if (json == null || json.length() > 8_000_000) return;
        String sub = sub();
        if (sub.isEmpty()) return;
        File file = packetFile(sub);
        File tmp = new File(file.getParentFile(), file.getName() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(json.getBytes(StandardCharsets.UTF_8));
        } catch (IOException error) {
            return;
        }
        if (!tmp.renameTo(file)) tmp.delete();
    }

    void restore(WebView view) {
        String sub = sub();
        if (sub.isEmpty() || view == null) return;
        try {
            JSONObject profile = new JSONObject();
            profile.put("name", activity.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("name", ""));
            profile.put("email", activity.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("email", ""));
            profile.put("sub", sub);
            String js = "try{if(!localStorage.getItem('fieldbook-google-account')){localStorage.setItem('fieldbook-google-account',"
                + JSONObject.quote(profile.toString())
                + ");window.dispatchEvent(new Event('fieldbook-account'));}}catch(e){}";
            view.evaluateJavascript(js, null);
        } catch (Exception ignored) {
            /* profile stays signed out until the next sign-in */
        }
    }

    private String sub() {
        String value = activity.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("sub", "");
        return value == null ? "" : value;
    }

    private void open(WebView hostView) {
        if (activity.isFinishing()) return;
        if (dialog != null && dialog.isShowing()) return;
        host = hostView;
        settled.set(false);
        desktopTried = false;
        if (!online()) {
            deliver(errorJson("No internet connection. Google sign-in needs a network."));
            return;
        }
        try {
            expectedState = randomUrl(16);
            codeVerifier = randomUrl(32);
        } catch (Exception error) {
            deliver(errorJson("Could not start Google sign-in."));
            return;
        }
        googleView = new WebView(activity);
        prepare(googleView, CHROME_MOBILE);
        googleView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return capture(request == null ? null : request.getUrl());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || !request.isForMainFrame() || !isCallback(request.getUrl())) return null;
                Uri uri = request.getUrl();
                activity.runOnUiThread(() -> capture(uri));
                return new WebResourceResponse(
                    "text/html",
                    "utf-8",
                    new ByteArrayInputStream("<html><body>Signing in…</body></html>".getBytes(StandardCharsets.UTF_8))
                );
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request == null || !request.isForMainFrame() || settled.get()) return;
                if (isCallback(request.getUrl())) return;
                deliver(errorJson("Could not reach Google. Check your connection."));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (settled.get() || view == null) return;
                view.evaluateJavascript(
                    "(function(){var t=(document.body&&document.body.innerText||'').slice(0,2500);return t;})()",
                    GoogleSignIn.this::onPageText
                );
            }
        });
        googleView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                if (resultMsg == null || googleView == null) return false;
                WebView child = new WebView(activity);
                prepare(child, googleView.getSettings().getUserAgentString());
                child.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                        Uri uri = request == null ? null : request.getUrl();
                        if (uri != null && googleView != null) googleView.loadUrl(uri.toString());
                        return true;
                    }
                });
                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(child);
                resultMsg.sendToTarget();
                return true;
            }
        });

        Button cancel = new Button(activity);
        cancel.setText("Cancel");
        cancel.setOnClickListener(v -> {
            if (dialog != null) dialog.cancel();
        });
        LinearLayout root = new LinearLayout(activity);
        root.setOrientation(LinearLayout.VERTICAL);
        root.addView(cancel, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        root.addView(googleView, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        dialog = new Dialog(activity, android.R.style.Theme_DeviceDefault_NoActionBar_Fullscreen);
        dialog.setContentView(root);
        dialog.setCancelable(true);
        dialog.setOnCancelListener(d -> {
            if (!settled.get()) deliver(null);
        });
        dialog.show();
        googleView.loadUrl(authorizeUrl());
    }

    private void prepare(WebView view, String agent) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUserAgentString(agent);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        hideAppHeader(settings);
        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(view, true);
    }

    private static void hideAppHeader(WebSettings settings) {
        try {
            Class<?> feature = Class.forName("androidx.webkit.WebViewFeature");
            Class<?> compat = Class.forName("androidx.webkit.WebSettingsCompat");
            Object supported = feature.getMethod("isFeatureSupported", String.class).invoke(null, "REQUESTED_WITH_HEADER_CONTROL");
            if (!Boolean.TRUE.equals(supported)) return;
            int mode = compat.getField("REQUESTED_WITH_HEADER_MODE_NO_HEADER").getInt(null);
            compat.getMethod("setRequestedWithHeaderMode", WebSettings.class, int.class).invoke(null, settings, mode);
        } catch (Throwable ignored) {
            /* Chrome user agent is still set */
        }
    }

    private boolean online() {
        ConnectivityManager manager = (ConnectivityManager) activity.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (manager == null) return true;
        Network network = manager.getActiveNetwork();
        return network != null;
    }

    private String authorizeUrl() {
        try {
            return AUTHORIZE
                + "?client_id=" + url(CLIENT_ID)
                + "&redirect_uri=" + url(REDIRECT)
                + "&response_type=code"
                + "&scope=" + url("openid profile email")
                + "&idp=google"
                + "&prompt=login"
                + "&state=" + url(expectedState)
                + "&code_challenge=" + url(challenge(codeVerifier))
                + "&code_challenge_method=S256";
        } catch (Exception error) {
            return AUTHORIZE;
        }
    }

    private boolean capture(Uri uri) {
        if (!isCallback(uri) || settled.get()) return false;
        String state = uri.getQueryParameter("state");
        if (state != null && !state.isEmpty() && !state.equals(expectedState)) {
            deliver(errorJson("Google sign-in did not match this device. Try again."));
            return true;
        }
        String error = uri.getQueryParameter("error");
        if (error != null && !error.isEmpty()) {
            String description = uri.getQueryParameter("error_description");
            deliver(errorJson(description == null || description.isEmpty() ? error : description));
            return true;
        }
        String code = uri.getQueryParameter("code");
        if (code == null || code.isEmpty()) return false;
        exchange(code);
        return true;
    }

    private static boolean isCallback(Uri uri) {
        if (uri == null) return false;
        boolean hasResult = uri.getQueryParameter("code") != null || uri.getQueryParameter("error") != null;
        if (!hasResult) return false;
        if ("fieldbook".equals(uri.getScheme())) return true;
        String host = uri.getHost();
        return host != null && (host.equals("oauth.grok-sandbox.com") || host.endsWith(".grok-sandbox.com"));
    }

    private void onPageText(String raw) {
        if (settled.get() || raw == null) return;
        String text = raw;
        if (text.length() >= 2 && text.startsWith("\"") && text.endsWith("\"")) {
            text = text.substring(1, text.length() - 1).replace("\\n", " ").replace("\\\"", "\"");
        }
        String lower = text.toLowerCase();
        boolean blocked = lower.contains("disallowed_useragent") || lower.contains("this browser or app may not be secure");
        if (blocked) {
            if (!desktopTried && googleView != null) {
                desktopTried = true;
                googleView.getSettings().setUserAgentString(CHROME_DESKTOP);
                googleView.loadUrl(authorizeUrl());
                return;
            }
            deliver(errorJson("Google blocked the in-app browser. Update Android System WebView and try again."));
            return;
        }
        if (lower.contains("redirect_uri is invalid") || lower.contains("not registered for this client")) {
            deliver(errorJson("Google sign-in was rejected. Try again."));
        }
    }

    private void exchange(String code) {
        if (!settled.compareAndSet(false, true)) return;
        activity.runOnUiThread(this::closeUi);
        final String verifier = codeVerifier;
        new Thread(() -> {
            try {
                String body = "grant_type=authorization_code"
                    + "&code=" + url(code)
                    + "&redirect_uri=" + url(REDIRECT)
                    + "&client_id=" + url(CLIENT_ID)
                    + "&client_secret=" + url(CLIENT_SECRET)
                    + "&code_verifier=" + url(verifier);
                JSONObject token = new JSONObject(http(TOKEN, "POST", body, null));
                if (token.has("error")) {
                    finish(errorJson(clean(token.optString("error_description", "Could not finish Google sign-in."))));
                    return;
                }
                String access = token.optString("access_token", "");
                JSONObject info = null;
                if (!access.isEmpty()) {
                    JSONObject fetched = new JSONObject(http(USERINFO, "GET", null, access));
                    if (!fetched.has("error")) info = fetched;
                }
                if (info == null && token.has("id_token")) info = jwtPayload(token.optString("id_token"));
                if (info == null) {
                    finish(errorJson("Could not read the Google account."));
                    return;
                }
                String accountSub = info.optString("sub", "");
                String email = info.optString("email", "");
                String name = info.optString("name", "");
                if (accountSub.isEmpty() && email.isEmpty() && name.isEmpty()) {
                    finish(errorJson("Google did not share an account."));
                    return;
                }
                activity.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit()
                    .putString("sub", accountSub)
                    .putString("email", email)
                    .putString("name", name)
                    .apply();
                JSONObject profile = new JSONObject();
                profile.put("name", name);
                profile.put("email", email);
                profile.put("sub", accountSub);
                finish(profile.toString());
            } catch (Exception error) {
                finish(errorJson(clean(error.getMessage())));
            }
        }).start();
    }

    private void finish(String payload) {
        activity.runOnUiThread(() -> {
            closeUi();
            if (host == null) return;
            String quoted = JSONObject.quote(payload);
            boolean failed = true;
            try {
                failed = !new JSONObject(payload).optString("error").isEmpty();
            } catch (Exception ignored) {
                failed = true;
            }
            StringBuilder js = new StringBuilder();
            if (!failed) {
                js.append("try{localStorage.setItem('fieldbook-google-account',").append(quoted).append(")}catch(e){}");
                js.append("window.dispatchEvent(new Event('fieldbook-account'));");
            }
            js.append("window.__fieldbookGoogleDone&&window.__fieldbookGoogleDone(").append(quoted).append(")");
            host.evaluateJavascript(js.toString(), null);
        });
    }

    private void deliver(String payloadOrNull) {
        if (!settled.compareAndSet(false, true)) return;
        activity.runOnUiThread(() -> {
            closeUi();
            if (host == null) return;
            if (payloadOrNull == null) {
                host.evaluateJavascript("window.__fieldbookGoogleDone&&window.__fieldbookGoogleDone(null)", null);
                return;
            }
            String quoted = JSONObject.quote(payloadOrNull);
            host.evaluateJavascript("window.__fieldbookGoogleDone&&window.__fieldbookGoogleDone(" + quoted + ")", null);
        });
    }

    private void closeUi() {
        Dialog current = dialog;
        dialog = null;
        if (current != null) {
            current.setOnCancelListener(null);
            if (current.isShowing()) current.dismiss();
        }
        WebView view = googleView;
        googleView = null;
        if (view != null) {
            view.stopLoading();
            if (view.getParent() instanceof ViewGroup parent) {
                parent.removeView(view);
            }
            view.destroy();
        }
    }

    private File packetFile(String accountSub) {
        String safe = accountSub.replaceAll("[^a-zA-Z0-9_-]", "");
        if (safe.isEmpty()) safe = "account";
        if (safe.length() > 80) safe = safe.substring(0, 80);
        File dir = new File(activity.getFilesDir(), "account");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, safe + ".json");
    }

    private static String errorJson(String message) {
        try {
            return new JSONObject().put("error", clean(message)).toString();
        } catch (Exception error) {
            return "{\"error\":\"Could not sign in with Google.\"}";
        }
    }

    private static String clean(String message) {
        if (message == null || message.isEmpty()) return "Could not sign in with Google.";
        String trimmed = message.replace('\n', ' ').trim();
        if (trimmed.length() > 180) trimmed = trimmed.substring(0, 180);
        return trimmed;
    }

    private static JSONObject jwtPayload(String jwt) throws Exception {
        String[] parts = jwt.split("\\.");
        if (parts.length < 2) throw new IOException("Could not read the Google account.");
        String payload = parts[1];
        int pad = (4 - payload.length() % 4) % 4;
        StringBuilder padded = new StringBuilder(payload);
        for (int i = 0; i < pad; i++) padded.append('=');
        byte[] json = android.util.Base64.decode(padded.toString(), android.util.Base64.URL_SAFE);
        return new JSONObject(new String(json, StandardCharsets.UTF_8));
    }

    private static String http(String endpoint, String method, String body, String bearer) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(endpoint).openConnection();
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(20000);
        conn.setRequestMethod(method);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("User-Agent", "Fieldbook");
        if (bearer != null) conn.setRequestProperty("Authorization", "Bearer " + bearer);
        if (body != null) {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bytes);
            }
        }
        int status = conn.getResponseCode();
        InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
        if (stream == null) throw new IOException("Could not reach Google.");
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] tmp = new byte[4096];
        int n;
        while ((n = stream.read(tmp)) >= 0) {
            buf.write(tmp, 0, n);
            if (buf.size() > 1_000_000) break;
        }
        stream.close();
        conn.disconnect();
        String text = buf.toString(StandardCharsets.UTF_8.name());
        if (text.isEmpty()) throw new IOException("Could not reach Google.");
        return text;
    }

    private static String randomUrl(int bytes) {
        byte[] buf = new byte[bytes];
        new SecureRandom().nextBytes(buf);
        return android.util.Base64.encodeToString(buf, android.util.Base64.URL_SAFE | android.util.Base64.NO_WRAP | android.util.Base64.NO_PADDING);
    }

    private static String challenge(String verifier) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
        return android.util.Base64.encodeToString(digest, android.util.Base64.URL_SAFE | android.util.Base64.NO_WRAP | android.util.Base64.NO_PADDING);
    }

    private static String url(String value) throws Exception {
        return URLEncoder.encode(value, "UTF-8");
    }
}
