package io.github.mbsweets.dukandardiary;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.SystemClock;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

/**
 * दुकानदार डायरी का ऐप: अपना WebView, जिसमें लाइव वेब ऐप खुलता है।
 * हिसाब (IndexedDB) ऐप की अपनी जगह में रहता है — Chrome का Clear data इसे नहीं छूता।
 * जो चीज़ें WebView में नहीं चलतीं (Google लॉगिन, शेयर, सूचना, आवाज़, स्कैनर, फ़ाइल सेव, प्रिंट), वो window.DDNative से फ़ोन करता है।
 */
public class MainActivity extends Activity {
    private static final String HOST = "mbsweets.github.io", PATH = "/dukandar-diary";
    private static final int REQ_FILE = 11, REQ_PERM = 20;
    private WebView web;
    private View topBar, bottomBar;
    private boolean loaded = false, offline = false;
    private long backAt = 0;
    private ValueCallback<Uri[]> fileCb;
    private Uri camUri;
    private SpeechRecognizer sr;
    private int permSeq = REQ_PERM;
    private final Map<Integer, PermDone> perms = new HashMap<>();

    interface PermDone { void done(boolean ok); }

    @Override
    protected void onCreate(Bundle b) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        super.onCreate(b);
        final long t0 = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(() -> !loaded && SystemClock.uptimeMillis() - t0 < 3500);
        ReminderReceiver.channel(this);

        // पूरी स्क्रीन, ऊपर ब्रांड रंग, नीचे सफ़ेद; कीबोर्ड खुले तो पेज ऊपर खिसके
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(ContextCompat.getColor(this, R.color.paper));
        topBar = new View(this);
        topBar.setBackgroundColor(ContextCompat.getColor(this, R.color.brand));
        bottomBar = new View(this);
        bottomBar.setBackgroundColor(ContextCompat.getColor(this, R.color.nav));
        web = new WebView(this);
        root.addView(topBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(bottomBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, ins) -> {
            int top = ins.getInsets(WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()).top;
            int bottom = Math.max(ins.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom, ins.getInsets(WindowInsetsCompat.Type.ime()).bottom);
            int side = ins.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()).left;
            topBar.getLayoutParams().height = top;
            bottomBar.getLayoutParams().height = bottom;
            v.setPadding(side, 0, ins.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()).right, 0);
            topBar.requestLayout();
            bottomBar.requestLayout();
            return WindowInsetsCompat.CONSUMED;
        });
        WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(getWindow(), root);
        ic.setAppearanceLightStatusBars(false);
        ic.setAppearanceLightNavigationBars(true);

        setupWeb();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        if (b != null) web.restoreState(b);
        else web.loadUrl(startUrl(getIntent()));
    }

    private String startUrl(Intent in) {
        String base = getString(R.string.launchUrl);
        Uri d = in == null ? null : in.getData();
        if (d != null && HOST.equals(d.getHost()) && d.getPath() != null && d.getPath().startsWith(PATH)) return d.toString();
        String u = in == null ? null : in.getStringExtra("url");
        if (u != null && u.startsWith("#")) return base + u;
        return base;
    }

    @Override
    protected void onNewIntent(Intent in) {
        super.onNewIntent(in);
        setIntent(in);
        String u = in.getStringExtra("url");
        if (in.getData() != null) web.loadUrl(startUrl(in));
        else if (u != null && u.startsWith("#")) web.evaluateJavascript("location.hash=" + JSONObject.quote(u.substring(1)), null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }

    @Override
    protected void onDestroy() { if (sr != null) sr.destroy(); web.destroy(); super.onDestroy(); }

    private static boolean own(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(PATH);
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private void setupWeb() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setSupportMultipleWindows(false);
        s.setUserAgentString(s.getUserAgentString() + " DDApp/" + version());
        CookieManager.getInstance().setAcceptCookie(true);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(ContextCompat.getColor(this, R.color.paper));
        web.addJavascriptInterface(new Bridge(), "DDNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame()) return false;
                if (own(r.getUrl())) return false;
                openExternal(r.getUrl().toString());
                return true;
            }
            @Override
            public void onPageFinished(WebView v, String url) { loaded = true; }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame() || offline) return;
                offline = true;
                loaded = true;
                v.loadDataWithBaseURL(null, "<!doctype html><meta name=viewport content='width=device-width'><body style=\"font-family:sans-serif;background:#FBF8F1;color:#2A1A10;text-align:center;padding:30vh 1.5rem 0\">"
                    + "<h2 style=\"color:#7A1F1F\">इंटरनेट नहीं मिला</h2><p>पहली बार खोलने के लिए एक बार इंटरनेट चाहिए। उसके बाद ऐप बिना नेट के भी खुलेगा।</p>"
                    + "<button onclick=\"DDNative.retry()\" style=\"font-size:1.1rem;padding:.8rem 2rem;border:0;border-radius:12px;background:#7A1F1F;color:#fff\">फिर से कोशिश करें</button></body>", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                boolean img = false;
                for (String t : p.getAcceptTypes()) if (t != null && t.startsWith("image")) img = true;
                final boolean wantCam = img, onlyCam = img && p.isCaptureEnabled();
                if (wantCam) need(Manifest.permission.CAMERA, ok -> pickFile(p, ok, onlyCam));
                else pickFile(p, false, false);
                return true;
            }
            @Override
            public void onPermissionRequest(PermissionRequest r) {
                runOnUiThread(() -> {
                    ArrayList<String> want = new ArrayList<>();
                    for (String res : r.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) want.add(Manifest.permission.CAMERA);
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) want.add(Manifest.permission.RECORD_AUDIO);
                    }
                    if (want.isEmpty()) { r.deny(); return; }
                    needAll(want.toArray(new String[0]), ok -> { if (ok) r.grant(r.getResources()); else r.deny(); });
                });
            }
            @Override
            public boolean onJsAlert(WebView v, String url, String msg, JsResult res) {
                new AlertDialog.Builder(MainActivity.this).setMessage(msg).setPositiveButton("ठीक है", (d, w) -> res.confirm())
                    .setOnCancelListener(d -> res.cancel()).show();
                return true;
            }
            @Override
            public boolean onJsConfirm(WebView v, String url, String msg, JsResult res) {
                new AlertDialog.Builder(MainActivity.this).setMessage(msg).setPositiveButton("हाँ", (d, w) -> res.confirm())
                    .setNegativeButton("नहीं", (d, w) -> res.cancel()).setOnCancelListener(d -> res.cancel()).show();
                return true;
            }
            @Override
            public boolean onJsPrompt(WebView v, String url, String msg, String def, JsPromptResult res) {
                EditText et = new EditText(MainActivity.this);
                et.setText(def);
                new AlertDialog.Builder(MainActivity.this).setMessage(msg).setView(et)
                    .setPositiveButton("ठीक है", (d, w) -> res.confirm(et.getText().toString()))
                    .setNegativeButton("रद्द करें", (d, w) -> res.cancel()).setOnCancelListener(d -> res.cancel()).show();
                return true;
            }
        });
    }

    private void pickFile(WebChromeClient.FileChooserParams p, boolean camOk, boolean onlyCam) {
        Intent cam = null;
        if (camOk) {
            try {
                File dir = new File(getCacheDir(), "dd_cam");
                dir.mkdirs();
                File f = new File(dir, "photo-" + System.currentTimeMillis() + ".jpg");
                camUri = FileProvider.getUriForFile(this, getString(R.string.providerAuthority), f);
                cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, camUri)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception e) { cam = null; }
        }
        Intent pick;
        if (onlyCam && cam != null) pick = cam;
        else {
            Intent get = p.createIntent();
            if (p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) get.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            pick = Intent.createChooser(get, null);
            if (cam != null) pick.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
        }
        try { startActivityForResult(pick, REQ_FILE); }
        catch (ActivityNotFoundException e) { if (fileCb != null) fileCb.onReceiveValue(null); fileCb = null; }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILE || fileCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK) {
            if (data != null && data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                out = new Uri[n];
                for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data != null && data.getData() != null) out = new Uri[]{data.getData()};
            else if (camUri != null) out = new Uri[]{camUri};
        }
        fileCb.onReceiveValue(out);
        fileCb = null;
        camUri = null;
    }

    // ---------- फ़ोन की इजाज़त ----------
    private void need(String perm, PermDone d) { needAll(new String[]{perm}, d); }
    private void needAll(String[] ps, PermDone d) {
        ArrayList<String> miss = new ArrayList<>();
        for (String p : ps) if (ContextCompat.checkSelfPermission(this, p) != PackageManager.PERMISSION_GRANTED) miss.add(p);
        if (miss.isEmpty() || Build.VERSION.SDK_INT < 23) { d.done(true); return; }
        int code = ++permSeq;
        perms.put(code, d);
        requestPermissions(miss.toArray(new String[0]), code);
    }
    @Override
    public void onRequestPermissionsResult(int code, String[] ps, int[] res) {
        PermDone d = perms.remove(code);
        if (d == null) return;
        boolean ok = res.length > 0;
        for (int r : res) if (r != PackageManager.PERMISSION_GRANTED) ok = false;
        d.done(ok);
    }

    // ---------- पीछे जाना ----------
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { goBack(); }
    private void goBack() {
        if (web.canGoBack()) { web.goBack(); return; }
        long now = SystemClock.uptimeMillis();
        if (now - backAt < 2000) { finish(); return; }
        backAt = now;
        Toast.makeText(this, "बंद करने के लिए फिर से दबाएँ", Toast.LENGTH_SHORT).show();
    }

    // ---------- बाहर के लिंक: WhatsApp, UPI, फ़ोन, दूसरी साइटें ----------
    void openExternal(String url) {
        try {
            Intent it;
            if (url.startsWith("intent:")) {
                it = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                it.addCategory(Intent.CATEGORY_BROWSABLE);
                it.setComponent(null);
                it.setSelector(null);
                if (getPackageName().equals(it.getPackage()) && "ddshare".equals(it.getScheme())) {
                    ShareActivity.toWhatsApp(this, it.getStringExtra("phone"), it.getStringExtra("text"), it.getStringExtra("img"));
                    return;
                }
                try { startActivity(it); return; }
                catch (ActivityNotFoundException e) {
                    String fb = it.getStringExtra("browser_fallback_url");
                    if (fb != null) { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fb))); return; }
                    throw e;
                }
            }
            it = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            if (url.startsWith("upi:")) it = Intent.createChooser(it, "किस ऐप से पैसे भेजें?");
            startActivity(it);
        } catch (Exception e) {
            Toast.makeText(this, "इसे खोलने वाला ऐप नहीं मिला", Toast.LENGTH_SHORT).show();
        }
    }

    private String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    private void cb(String id, JSONObject v) {
        runOnUiThread(() -> web.evaluateJavascript("window.__ddcb&&__ddcb(" + JSONObject.quote(id) + "," + JSONObject.quote(v.toString()) + ")", null));
    }
    private static JSONObject obj(Object... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i + 1 < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); } catch (Exception e) { /* कुछ नहीं */ }
        return o;
    }
    private void sr(JSONObject v) {
        runOnUiThread(() -> web.evaluateJavascript("window.__ddsr&&__ddsr(" + JSONObject.quote(v.toString()) + ")", null));
    }
    private File writeCache(String dirName, String name, String b64) throws Exception {
        byte[] by = Base64.decode(b64, Base64.DEFAULT);
        File dir = new File(getCacheDir(), dirName);
        dir.mkdirs();
        File f = new File(dir, name.replaceAll("[\\\\/:*?\"<>|]", "_"));
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(by); }
        return f;
    }

    /** वेब ऐप के लिए window.DDNative — हर तरीका फ़ोन की अपनी चीज़ खोलता है */
    class Bridge {
        @JavascriptInterface public String version() { return MainActivity.this.version(); }

        @JavascriptInterface public void retry() {
            runOnUiThread(() -> { offline = false; web.loadUrl(getString(R.string.launchUrl)); });
        }

        @JavascriptInterface public void signIn(String id) {
            runOnUiThread(() -> {
                GetSignInWithGoogleOption opt = new GetSignInWithGoogleOption.Builder(getString(R.string.webClientId)).build();
                GetCredentialRequest req = new GetCredentialRequest.Builder().addCredentialOption(opt).build();
                CredentialManager.create(MainActivity.this).getCredentialAsync(MainActivity.this, req, new CancellationSignal(),
                    ContextCompat.getMainExecutor(MainActivity.this),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override public void onResult(GetCredentialResponse r) {
                            try {
                                Credential c = r.getCredential();
                                if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                    GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(c.getData());
                                    cb(id, obj("token", g.getIdToken(), "email", g.getId()));
                                } else cb(id, obj("error", "type"));
                            } catch (Exception e) { cb(id, obj("error", "parse")); }
                        }
                        @Override public void onError(GetCredentialException e) {
                            boolean cancel = e instanceof GetCredentialCancellationException;
                            cb(id, obj("error", cancel ? "cancel" : String.valueOf(e.getType()), "cancel", cancel));
                        }
                    });
            });
        }

        @JavascriptInterface public void signOut() {
            runOnUiThread(() -> CredentialManager.create(MainActivity.this).clearCredentialStateAsync(new ClearCredentialStateRequest(), null,
                ContextCompat.getMainExecutor(MainActivity.this), new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void v) { }
                    @Override public void onError(ClearCredentialException e) { }
                }));
        }

        @JavascriptInterface public void share(String phone, String text, String b64) {
            runOnUiThread(() -> { try { ShareActivity.toWhatsApp(MainActivity.this, phone, text, b64); } catch (Exception e) { toast("शेयर नहीं हो पाया"); } });
        }

        @JavascriptInterface public void shareText(String text, String title) {
            runOnUiThread(() -> {
                Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                if (title != null && !title.isEmpty()) s.putExtra(Intent.EXTRA_SUBJECT, title);
                startActivity(Intent.createChooser(s, null));
            });
        }

        @JavascriptInterface public void shareFile(String name, String mime, String b64, String text) {
            runOnUiThread(() -> {
                try {
                    File f = writeCache("dd_share", name, b64);
                    Uri u = FileProvider.getUriForFile(MainActivity.this, getString(R.string.providerAuthority), f);
                    Intent s = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if (text != null && !text.isEmpty()) s.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(s, null));
                } catch (Exception e) { toast("शेयर नहीं हो पाया"); }
            });
        }

        @JavascriptInterface public void saveFile(String name, String mime, String b64) {
            runOnUiThread(() -> {
                try {
                    byte[] by = Base64.decode(b64, Base64.DEFAULT);
                    if (Build.VERSION.SDK_INT >= 29) {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                        cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                        cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/DukandarDiary");
                        Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                        if (u == null) throw new Exception("insert");
                        try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) throw new Exception("open"); o.write(by); }
                        toast("फ़ोन के Downloads/DukandarDiary में सेव: " + name);
                    } else {
                        File f = writeCache("dd_share", name, b64);
                        Uri u = FileProvider.getUriForFile(MainActivity.this, getString(R.string.providerAuthority), f);
                        startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "फ़ाइल कहाँ रखें?"));
                    }
                } catch (Exception e) { toast("फ़ाइल सेव नहीं हो पाई"); }
            });
        }

        @JavascriptInterface public void print() {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                pm.print(getString(R.string.appName), web.createPrintDocumentAdapter("dukandar-diary"), new PrintAttributes.Builder().build());
            });
        }

        @JavascriptInterface public void openExternal(String url) { runOnUiThread(() -> MainActivity.this.openExternal(url)); }

        @JavascriptInterface public String notifPerm() {
            if (NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled()) return "granted";
            if (Build.VERSION.SDK_INT >= 33 && ReminderReceiver.prefs(MainActivity.this).getBoolean("notifAsked", false)) return "denied";
            return Build.VERSION.SDK_INT >= 33 ? "default" : "denied";
        }

        @JavascriptInterface public void notifAsk(String id) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 33) { cb(id, obj("p", notifPerm())); return; }
                ReminderReceiver.prefs(MainActivity.this).edit().putBoolean("notifAsked", true).apply();
                need(Manifest.permission.POST_NOTIFICATIONS, ok -> cb(id, obj("p", ok ? "granted" : "denied")));
            });
        }

        @JavascriptInterface public void notify(String title, String body, String tag, String url) {
            ReminderReceiver.show(MainActivity.this, tag, title, body, url);
        }

        @JavascriptInterface public void plan(String json) { ReminderReceiver.schedule(MainActivity.this, json); }

        @JavascriptInterface public void scan(String id) {
            runOnUiThread(() -> {
                GmsBarcodeScannerOptions o = new GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8,
                    Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E, Barcode.FORMAT_CODE_128, Barcode.FORMAT_CODE_39, Barcode.FORMAT_QR_CODE).build();
                GmsBarcodeScanning.getClient(MainActivity.this, o).startScan()
                    .addOnSuccessListener(bc -> cb(id, obj("code", bc.getRawValue())))
                    .addOnCanceledListener(() -> cb(id, obj("cancel", true)))
                    .addOnFailureListener(e -> cb(id, obj("error", String.valueOf(e.getMessage()))));
            });
        }

        @JavascriptInterface public void speechStart(String lang, boolean interim) {
            runOnUiThread(() -> need(Manifest.permission.RECORD_AUDIO, ok -> {
                if (!ok) { sr(obj("t", "e", "error", "not-allowed")); sr(obj("t", "end")); return; }
                if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) { sr(obj("t", "e", "error", "service-not-allowed")); sr(obj("t", "end")); return; }
                if (sr != null) sr.destroy();
                sr = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                sr.setRecognitionListener(new RecognitionListener() {
                    boolean ended = false;
                    private void end() { if (!ended) { ended = true; sr(obj("t", "end")); } }
                    private String first(Bundle r) { ArrayList<String> l = r == null ? null : r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return l == null || l.isEmpty() ? null : l.get(0); }
                    @Override public void onReadyForSpeech(Bundle p) { }
                    @Override public void onBeginningOfSpeech() { }
                    @Override public void onRmsChanged(float v) { }
                    @Override public void onBufferReceived(byte[] b) { }
                    @Override public void onEndOfSpeech() { }
                    @Override public void onError(int e) {
                        String m = e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                            : e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "no-speech" : "network";
                        sr(obj("t", "e", "error", m));
                        end();
                    }
                    @Override public void onResults(Bundle r) { String t = first(r); if (t != null) sr(obj("t", "r", "text", t, "fin", true)); end(); }
                    @Override public void onPartialResults(Bundle r) { String t = first(r); if (t != null && interim) sr(obj("t", "r", "text", t, "fin", false)); }
                    @Override public void onEvent(int t, Bundle p) { }
                });
                Intent it = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, interim)
                    .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                sr.startListening(it);
            }));
        }

        @JavascriptInterface public void speechStop() { runOnUiThread(() -> { if (sr != null) sr.stopListening(); }); }
    }

    private void toast(String m) { runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show()); }
}
