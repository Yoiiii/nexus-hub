package com.nexushub.app.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class UserProfile(
    val id: String = "",
    val email: String = "",
    @SerialName("display_name") val displayName: String = "Alex Chen",
    val bio: String = "",
    @SerialName("avatar_url") val avatarUrl: String? = null,
    val role: String = "member"
) {
    val isAdmin: Boolean
        get() = role == "owner" || role == "admin"

    val roleLabel: String
        get() = when (role) {
            "owner" -> "超级管理员"
            "admin" -> "管理员"
            else -> "普通成员"
        }
}

@Serializable
data class AppCategory(
    val id: String,
    val name: String,
    val slug: String = "",
    @SerialName("sort_order") val sortOrder: Int = 0
)

@Serializable
data class AndroidAppConfig(
    @SerialName("show_toolbar") val showToolbar: Boolean = true,
    @SerialName("pull_to_refresh") val pullToRefresh: Boolean = true,
    @SerialName("enable_js_bridge") val enableJsBridge: Boolean = false,
    @SerialName("custom_ua") val customUa: String? = null
)

@Serializable
data class IntegratedApp(
    val id: String,
    @SerialName("category_id") val categoryId: String? = null,
    val name: String,
    val slug: String = "",
    val description: String = "",
    val url: String,
    val icon: String = "globe",
    @SerialName("accent_color") val accentColor: String = "#4f46e5",
    @SerialName("auth_mode") val authMode: String = "same_domain_cookie",
    @SerialName("access_scope") val accessScope: String = "restricted",
    val platforms: List<String> = listOf("web", "android"),
    @SerialName("android_config") val androidConfig: AndroidAppConfig = AndroidAppConfig(),
    @SerialName("is_pinned") val isPinned: Boolean = false,
    @SerialName("is_enabled") val isEnabled: Boolean = true,
    @SerialName("sort_order") val sortOrder: Int = 0
) {
    val authBadgeLabel: String
        get() = when (authMode) {
            "same_domain_cookie" -> "同域免登"
            "webview_bridge" -> "Cookie + Bridge"
            else -> "独立会话"
        }

    val accessScopeLabel: String
        get() = if (accessScope == "all") "全员可见" else "仅授权可见"
}

@Serializable
data class AuthSessionUser(
    val id: String = "",
    val email: String? = null
)

@Serializable
data class AuthSession(
    @SerialName("access_token") val accessToken: String,
    @SerialName("refresh_token") val refreshToken: String,
    @SerialName("token_type") val tokenType: String = "bearer",
    @SerialName("expires_in") val expiresIn: Long = 3600,
    @SerialName("expires_at") val expiresAt: Long = (System.currentTimeMillis() / 1000L) + 3600L,
    val user: AuthSessionUser? = null
)

@Serializable
data class BootstrapResponse(
    @SerialName("is_demo_mode") val isDemoMode: Boolean = false,
    @SerialName("cookie_domain") val cookieDomain: String = ".nexushub.dev",
    val profile: UserProfile = UserProfile(),
    val categories: List<AppCategory> = emptyList(),
    val apps: List<IntegratedApp> = emptyList()
)

@Serializable
data class SingleAppResponse(
    val app: IntegratedApp
)
