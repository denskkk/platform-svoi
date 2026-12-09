package com.sviy_dlya_svoih.android;

import android.os.Bundle;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    private long lastRecover = 0;
    private int recoverCount = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Bridge bridge = getBridge();
        if (bridge == null) return;
        // Если Android убил процесс WebView (нехватка памяти / сбой Chromium) и приложение это не обработало,
        // система закрывает всё приложение («приложение остановлено»). Вместо этого пересоздаём экран с новым WebView.
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.e("SviyApp", "WebView render process gone, didCrash=" + detail.didCrash());
                long now = System.currentTimeMillis();
                if (now - lastRecover > 60_000) recoverCount = 0;
                lastRecover = now;
                recoverCount++;
                if (recoverCount <= 3) {
                    runOnUiThread(() -> recreate());
                } else {
                    runOnUiThread(() -> finish()); // не зацикливаемся, если WebView падает сразу при загрузке
                }
                return true;
            }
        });
    }
}
