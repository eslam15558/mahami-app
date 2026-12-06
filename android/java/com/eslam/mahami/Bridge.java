package com.eslam.mahami;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;

public class Bridge {
    private final MainActivity act;

    Bridge(MainActivity a, WebView w) { this.act = a; }

    @JavascriptInterface
    public String network() { return act.online() ? "online" : "offline"; }

    @JavascriptInterface
    public void printPage() { act.printPage(); }

    @JavascriptInterface
    public void openFile(String mime, String base64) { act.openFile(mime, base64); }

    @JavascriptInterface
    public void saveBackup(String name, String text) { act.saveBackup(name, text); }

    @JavascriptInterface
    public boolean saveState(String json) {
        try { StateStore.write(act.getFilesDir(), json); return true; } catch (Throwable t) { return false; }
    }

    @JavascriptInterface
    public String loadState() { return StateStore.read(act.getFilesDir()); }

    @JavascriptInterface
    public String platform() { return "android"; }
}
