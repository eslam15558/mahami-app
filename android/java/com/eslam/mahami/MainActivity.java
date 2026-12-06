package com.eslam.mahami;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.view.KeyEvent;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLDecoder;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final int REQ_FILE = 4711;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        int fs = Math.round(100 * getResources().getConfiguration().fontScale);
        s.setTextZoom(Math.max(85, Math.min(200, fs)));

        web.addJavascriptInterface(new Bridge(this, web), "AndroidApp");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) { web.goBack(); return; }
        super.onBackPressed();
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) { onBackPressed(); return true; }
        return super.onKeyDown(code, e);
    }

    boolean online() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            NetworkInfo ni = cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected();
        } catch (Throwable t) { return true; }
    }

    void printPage() {
        runOnUiThread(new Runnable() {
            public void run() {
                try {
                    PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                    PrintDocumentAdapter a = web.createPrintDocumentAdapter("مستند المكتب");
                    pm.print("office-doc", a, new PrintAttributes.Builder().build());
                } catch (Throwable t) {
                    Toast.makeText(MainActivity.this, "تعذر فتح الطباعة", Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    void saveBackup(String name, String text) {
        try {
            if (name == null || name.contains("/") || name.contains("..")) name = "backup.json";
            File f = new File(getCacheDir(), name);
            FileOutputStream out = new FileOutputStream(f);
            out.write(text.getBytes("UTF-8"));
            out.close();
            Uri u = Uri.parse("content://com.eslam.mahami.files/" + f.getName());
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/json");
            i.putExtra(Intent.EXTRA_STREAM, u);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "حفظ النسخة الاحتياطية"));
        } catch (Throwable t) {
            Toast.makeText(this, "تعذر تصدير النسخة", Toast.LENGTH_SHORT).show();
        }
    }

    void openFile(String mime, String b64) {
        try {
            byte[] data = Base64.decode(b64, Base64.DEFAULT);
            String ext = mime.contains("pdf") ? ".pdf" : mime.contains("png") ? ".png" : mime.contains("word") ? ".docx" : ".jpg";
            File f = new File(getCacheDir(), "view-" + System.currentTimeMillis() + ext);
            FileOutputStream out = new FileOutputStream(f);
            out.write(data);
            out.close();
            Uri u = Uri.parse("content://com.eslam.mahami.files/" + f.getName());
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, mime);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Throwable t) {
            Toast.makeText(this, "تعذر فتح الملف", Toast.LENGTH_SHORT).show();
        }
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (u == null || !HOST.equals(u.getHost())) return null;
            String path = u.getPath();
            if (path == null || path.length() == 0 || "/".equals(path)) path = "/index.html";
            try { path = URLDecoder.decode(path, "UTF-8"); } catch (Exception ignored) { }
            if (path.contains("..")) return null;
            String asset = "www" + path;
            try {
                InputStream in = getAssets().open(asset);
                WebResourceResponse r = new WebResourceResponse(mimeOf(path), encOf(path), in);
                Map<String, String> h = new HashMap<String, String>();
                h.put("Cache-Control", "no-cache");
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8",
                        new ByteArrayInputStream(("404 " + path).getBytes()));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (u == null) return false;
            if (HOST.equals(u.getHost())) return false;
            String scheme = u.getScheme() == null ? "" : u.getScheme();
            if (scheme.startsWith("http")) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Throwable t) { /* لا تطبيق مناسب */ }
                return true;
            }
            if ("mailto".equals(scheme) || "tel".equals(scheme) || "whatsapp".equals(scheme)) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Throwable t) { }
                return true;
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            v.evaluateJavascript(INJECT, null);
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
            fileCallback = cb;
            try {
                Intent i = params.createIntent();
                i.addCategory(Intent.CATEGORY_OPENABLE);
                startActivityForResult(Intent.createChooser(i, "اختر ملف"), REQ_FILE);
                return true;
            } catch (Throwable t) {
                fileCallback = null;
                return false;
            }
        }

        @Override
        public boolean onJsAlert(WebView v, String url, String msg, final JsResult r) {
            new AlertDialog.Builder(MainActivity.this).setMessage(msg)
                    .setPositiveButton("حسنًا", new android.content.DialogInterface.OnClickListener() {
                        public void onClick(android.content.DialogInterface d, int w) { r.confirm(); }
                    })
                    .setCancelable(false).show();
            return true;
        }

        @Override
        public boolean onJsConfirm(WebView v, String url, String msg, final JsResult r) {
            new AlertDialog.Builder(MainActivity.this).setMessage(msg)
                    .setPositiveButton("موافق", new android.content.DialogInterface.OnClickListener() {
                        public void onClick(android.content.DialogInterface d, int w) { r.confirm(); }
                    })
                    .setNegativeButton("إلغاء", new android.content.DialogInterface.OnClickListener() {
                        public void onClick(android.content.DialogInterface d, int w) { r.cancel(); }
                    })
                    .setCancelable(false).show();
            return true;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE) {
            Uri[] out = null;
            if (res == RESULT_OK && data != null) {
                if (data.getData() != null) out = new Uri[]{data.getData()};
                else if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    out = new Uri[n];
                    for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
                }
            }
            if (fileCallback != null) fileCallback.onReceiveValue(out);
            fileCallback = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    static String mimeOf(String p) {
        String x = p.toLowerCase();
        if (x.endsWith(".html")) return "text/html";
        if (x.endsWith(".js") || x.endsWith(".mjs")) return "text/javascript";
        if (x.endsWith(".css")) return "text/css";
        if (x.endsWith(".json")) return "application/json";
        if (x.endsWith(".png")) return "image/png";
        if (x.endsWith(".jpg") || x.endsWith(".jpeg")) return "image/jpeg";
        if (x.endsWith(".svg")) return "image/svg+xml";
        if (x.endsWith(".woff2")) return "font/woff2";
        if (x.endsWith(".woff")) return "font/woff";
        if (x.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }

    static String encOf(String p) {
        String x = p.toLowerCase();
        if (x.endsWith(".png") || x.endsWith(".jpg") || x.endsWith(".jpeg") || x.endsWith(".woff2") || x.endsWith(".woff")) return null;
        return "utf-8";
    }

    // يُحقن بعد كل تحميل: الطباعة الأصلية + فتح المستندات في تطبيق خارجي
    static final String INJECT =
        "(function(){if(window.__nativeHooked)return;window.__nativeHooked=true;" +
        "var o=window.open;window.open=function(u,n,f){try{if(u&&String(u).indexOf('blob:')===0){" +
        "fetch(u).then(function(r){return r.blob()}).then(function(b){var fr=new FileReader();" +
        "fr.onload=function(){try{window.AndroidApp.openFile(b.type||'application/octet-stream',String(fr.result).split(',')[1]);}catch(e){}};" +
        "fr.readAsDataURL(b);});return null;}}catch(e){}return o?o.call(window,u,n,f):null;};" +
        "window.print=function(){try{window.AndroidApp.printPage();}catch(e){}};" +
        "})();";
}
