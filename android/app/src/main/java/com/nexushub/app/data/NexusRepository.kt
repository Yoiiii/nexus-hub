package com.nexushub.app.data

import com.nexushub.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

class NexusRepository {
    private val json = Json { ignoreUnknownKeys = true }
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .build()

    val isSupabaseConfigured: Boolean
        get() = BuildConfig.SUPABASE_URL.isNotBlank() &&
            !BuildConfig.SUPABASE_URL.contains("your-project-ref") &&
            BuildConfig.SUPABASE_ANON_KEY.isNotBlank() &&
            !BuildConfig.SUPABASE_ANON_KEY.contains("your-supabase-anon-key")

    suspend fun signInWithPassword(email: String, password: String): Result<AuthSession> =
        withContext(Dispatchers.IO) {
            if (!isSupabaseConfigured) {
                return@withContext Result.success(
                    AuthSession(
                        accessToken = "demo-access-token",
                        refreshToken = "demo-refresh-token"
                    )
                )
            }

            runCatching {
                val payload = buildJsonObject {
                    put("email", email.trim())
                    put("password", password)
                }.toString()

                val endpoint = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/token?grant_type=password"
                val request = Request.Builder()
                    .url(endpoint)
                    .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                    .addHeader("Content-Type", "application/json")
                    .post(payload.toRequestBody(jsonMediaType))
                    .build()

                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        error("登录失败 (${response.code}): ${body.take(120)}")
                    }
                    json.decodeFromString<AuthSession>(body)
                }
            }
        }

    suspend fun fetchBootstrap(accessToken: String): Result<BootstrapResponse> =
        withContext(Dispatchers.IO) {
            if (!isSupabaseConfigured) {
                return@withContext Result.success(
                    DemoData.bootstrap.copy(cookieDomain = BuildConfig.COOKIE_DOMAIN)
                )
            }

            runCatching {
                val endpoint = "${BuildConfig.HUB_BASE_URL.trimEnd('/')}/api/mobile/bootstrap"
                val request = Request.Builder()
                    .url(endpoint)
                    .addHeader("Authorization", "Bearer $accessToken")
                    .get()
                    .build()

                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        error("拉取应用配置失败 (${response.code})")
                    }
                    json.decodeFromString<BootstrapResponse>(body)
                }
            }
        }

    suspend fun createApp(
        accessToken: String,
        name: String,
        url: String,
        authMode: String,
        accessScope: String,
        categoryId: String?
    ): Result<IntegratedApp> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = buildJsonObject {
                put("name", name.trim())
                put("url", url.trim())
                put("description", "移动端快捷集成的 Web 应用")
                put("auth_mode", authMode)
                put("access_scope", accessScope)
                put("icon", "sparkles")
                put("accent_color", "#4f46e5")
                put("is_pinned", true)
                if (!categoryId.isNullOrBlank()) {
                    put("category_id", categoryId)
                }
            }.toString()

            val endpoint = "${BuildConfig.HUB_BASE_URL.trimEnd('/')}/api/apps"
            val request = Request.Builder()
                .url(endpoint)
                .addHeader("Authorization", "Bearer $accessToken")
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(jsonMediaType))
                .build()

            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    error("添加应用失败 (${response.code})")
                }
                json.decodeFromString<SingleAppResponse>(body).app
            }
        }
    }

    suspend fun patchApp(
        accessToken: String,
        appId: String,
        isEnabled: Boolean? = null,
        accessScope: String? = null
    ): Result<IntegratedApp> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = buildJsonObject {
                if (isEnabled != null) put("is_enabled", isEnabled)
                if (accessScope != null) put("access_scope", accessScope)
            }.toString()

            val endpoint = "${BuildConfig.HUB_BASE_URL.trimEnd('/')}/api/apps/$appId"
            val request = Request.Builder()
                .url(endpoint)
                .addHeader("Authorization", "Bearer $accessToken")
                .addHeader("Content-Type", "application/json")
                .patch(payload.toRequestBody(jsonMediaType))
                .build()

            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    error("更新应用失败 (${response.code})")
                }
                json.decodeFromString<SingleAppResponse>(body).app
            }
        }
    }

    suspend fun signOutRemote(accessToken: String) = withContext(Dispatchers.IO) {
        if (!isSupabaseConfigured) return@withContext
        runCatching {
            val endpoint = "${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/logout"
            val request = Request.Builder()
                .url(endpoint)
                .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                .addHeader("Authorization", "Bearer $accessToken")
                .post("{}".toRequestBody(jsonMediaType))
                .build()
            client.newCall(request).execute().close()
        }
    }
}
