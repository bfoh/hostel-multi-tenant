package com.beddilo.app;

import android.os.Bundle;
import android.util.Log;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Runs the shell's own script (public/main.js, built from apps/mobile/src)
 * in every page the WebView loads.
 *
 * The WebView shows the live site (server.url in capacitor.config.ts), so
 * the bundled index.html that would normally <script>-load main.js is never
 * opened. Without this, the biometric lock, push registration, camera and
 * haptics bridges and role routing never ran on Android. iOS does the same
 * in MainViewController (SceneDelegate.swift).
 */
public class MainActivity extends BridgeActivity {

    private static final String TAG = "Beddilo";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final String script = bootScript();
        if (script == null) return;

        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                webView.evaluateJavascript(script, null);
            }
        });
    }

    private String bootScript() {
        try (InputStream in = getAssets().open("public/main.js")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return "window.BeddiloNative={pushReady:" + BuildConfig.PUSH_READY + "};"
                + out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            Log.e(TAG, "public/main.js missing from the build (run `npm run sync`)", e);
            return null;
        }
    }
}
