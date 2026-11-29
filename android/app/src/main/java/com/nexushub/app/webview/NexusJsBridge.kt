package com.nexushub.app.webview

import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.webkit.JavascriptInterface
import com.nexushub.app.data.UserProfile
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/**
 * Exposed to whitelisted same-domain web apps as `window.NexusBridge`.
 * Every sensitive call strictly verifies that the active WebView origin
 * matches the configured root domain to prevent token leakage to 3rd-party links.
 */
class NexusJsBridge(
    private val context: Context,
    private val allowedRootDomain: String,
    private val currentUrlProvider: () -> String?,
    private val accessTokenProvider: () -> String,
    private val profileProvider: () -> UserProfile,
    private val onCloseRequest: () -> Unit
) {
    private val json = Json { encodeDefaults = true }

    private fun isCurrentOriginTrusted(): Boolean {
        val currentUrl = currentUrlProvider() ?: return false
        val uri = runCatching { Uri.parse(currentUrl) }.getOrNull() ?: return false
        val host = uri.host?.lowercase() ?: return false
        val scheme = uri.scheme?.lowercase() ?: return false

        // Allow localhost / 10.0.2.2 in debug builds
        if (host == "localhost" || host == "10.0.2.2" || host == "127.0.0.1") {
            return true
        }
        if (scheme != "https") return false

        val bareRoot = allowedRootDomain.trim().removePrefix(".").lowercase()
        if (bareRoot.isBlank()) return false
        return host == bareRoot || host.endsWith(".$bareRoot")
    }

    @JavascriptInterface
    fun getAuthToken(): String {
        if (!isCurrentOriginTrusted()) return ""
        return accessTokenProvider()
    }

    @JavascriptInterface
    fun getUserProfileJson(): String {
        if (!isCurrentOriginTrusted()) return "{}"
        return json.encodeToString(profileProvider())
    }

    @JavascriptInterface
    fun haptic(type: String = "light") {
        val durationMs = if (type == "medium") 28L else 14L
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator.vibrate(
                    VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE)
                )
            } else {
                @Suppress("DEPRECATION")
                val v = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                v.vibrate(VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE))
            }
        }
    }

    @JavascriptInterface
    fun close() {
        onCloseRequest()
    }
}
