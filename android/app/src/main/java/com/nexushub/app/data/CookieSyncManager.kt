package com.nexushub.app.data

import android.net.Uri
import android.util.Base64
import android.webkit.CookieManager
import android.webkit.WebStorage
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.net.URLEncoder

/**
 * Syncs the native Supabase Auth session into Android WebView's CookieManager
 * using the exact @supabase/ssr cookie naming and chunking convention
 * ("sb-<projectRef>-auth-token", base64url encoded, 3180-byte chunk limit),
 * so all integrated web apps under the same root domain (e.g. .yourdomain.com)
 * are automatically signed in inside WebView.
 */
object CookieSyncManager {
    private const val MAX_CHUNK_SIZE = 3180
    private val json = Json { encodeDefaults = true }

    fun extractProjectRef(supabaseUrl: String): String? {
        val host = runCatching { Uri.parse(supabaseUrl).host }.getOrNull() ?: return null
        return host.substringBefore('.').takeIf { it.isNotBlank() }
    }

    fun syncSupabaseSession(
        supabaseUrl: String,
        cookieDomain: String,
        session: AuthSession
    ) {
        val projectRef = extractProjectRef(supabaseUrl) ?: return
        val cleanDomain = cookieDomain.trim()
        if (cleanDomain.isBlank()) return

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)

        val cookieBaseName = "sb-$projectRef-auth-token"
        val rawJson = json.encodeToString(session)
        val b64Url = Base64.encodeToString(
            rawJson.toByteArray(Charsets.UTF_8),
            Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING
        )
        val cookieValue = "base64-$b64Url"
        val encoded = URLEncoder.encode(cookieValue, "UTF-8")

        val hostForSet = "https://${cleanDomain.removePrefix(".")}"
        val attributes = "Domain=$cleanDomain; Path=/; SameSite=Lax; Secure"

        // Clear potential previous chunks first
        clearCookieChunks(cookieManager, hostForSet, cookieBaseName, cleanDomain)

        if (encoded.length <= MAX_CHUNK_SIZE) {
            cookieManager.setCookie(hostForSet, "$cookieBaseName=$cookieValue; $attributes")
        } else {
            val chunks = cookieValue.chunked(MAX_CHUNK_SIZE)
            chunks.forEachIndexed { index, chunk ->
                cookieManager.setCookie(hostForSet, "$cookieBaseName.$index=$chunk; $attributes")
            }
        }
        cookieManager.flush()
    }

    fun clearAllSessionCookies(supabaseUrl: String, cookieDomain: String) {
        val cookieManager = CookieManager.getInstance()
        val projectRef = extractProjectRef(supabaseUrl)
        val cleanDomain = cookieDomain.trim()

        if (projectRef != null && cleanDomain.isNotBlank()) {
            val hostForSet = "https://${cleanDomain.removePrefix(".")}"
            clearCookieChunks(cookieManager, hostForSet, "sb-$projectRef-auth-token", cleanDomain)
        }
        cookieManager.removeSessionCookies(null)
        cookieManager.flush()
    }

    fun clearWebViewStorage() {
        WebStorage.getInstance().deleteAllData()
    }

    private fun clearCookieChunks(
        cookieManager: CookieManager,
        host: String,
        baseName: String,
        domain: String
    ) {
        val expire = "Domain=$domain; Path=/; Max-Age=0; Secure"
        cookieManager.setCookie(host, "$baseName=; $expire")
        for (i in 0..5) {
            cookieManager.setCookie(host, "$baseName.$i=; $expire")
        }
    }
}
