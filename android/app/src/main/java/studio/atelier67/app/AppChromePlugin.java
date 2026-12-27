package studio.atelier67.app;

import android.graphics.Color;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Small app-owned chrome helper: Android 15+ draws system bars over the window
 * background, so StatusBar.setBackgroundColor() is a no-op. The editor is an
 * immersive darkroom; we tint the window (behind the inset WebView) to match
 * the current surface so the status/navigation bar strips never show a light
 * band around the photograph.
 */
@CapacitorPlugin(name = "AppChrome")
public class AppChromePlugin extends Plugin {

    @PluginMethod
    public void setWindowBackground(PluginCall call) {
        String color = call.getString("color");
        if (color == null) {
            call.reject("color is required");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                int parsed = Color.parseColor(color);
                getActivity().getWindow().getDecorView().setBackgroundColor(parsed);
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().setBackgroundColor(parsed);
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("Failed to set window background: " + e.getMessage());
            }
        });
    }
}
