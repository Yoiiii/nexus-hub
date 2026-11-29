package com.nexushub.app.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.nexushub.app.BuildConfig
import com.nexushub.app.data.AndroidAppConfig
import com.nexushub.app.data.AppCategory
import com.nexushub.app.data.AuthSession
import com.nexushub.app.data.CookieSyncManager
import com.nexushub.app.data.DemoData
import com.nexushub.app.data.IntegratedApp
import com.nexushub.app.data.NexusRepository
import com.nexushub.app.data.SessionStore
import com.nexushub.app.data.UserProfile
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class MainTab { APPS, MANAGE, PROFILE }

data class NexusUiState(
    val isLoggedIn: Boolean = false,
    val isLoading: Boolean = false,
    val isDemoMode: Boolean = true,
    val errorMessage: String? = null,
    val toastMessage: String? = null,
    val darkTheme: Boolean = false,
    val biometricEnabled: Boolean = true,
    val cookieDomain: String = BuildConfig.COOKIE_DOMAIN,
    val currentTab: MainTab = MainTab.APPS,
    val selectedCategoryId: String = "all",
    val searchQuery: String = "",
    val profile: UserProfile = DemoData.bootstrap.profile,
    val categories: List<AppCategory> = DemoData.bootstrap.categories,
    val apps: List<IntegratedApp> = DemoData.bootstrap.apps,
    val activeWebViewApp: IntegratedApp? = null,
    val currentAccessToken: String = ""
)

class NexusViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    private val repository = NexusRepository()

    private val _uiState = MutableStateFlow(
        NexusUiState(
            isDemoMode = !repository.isSupabaseConfigured,
            darkTheme = store.isDarkTheme(),
            biometricEnabled = store.isBiometricEnabled(),
            cookieDomain = BuildConfig.COOKIE_DOMAIN
        )
    )
    val uiState: StateFlow<NexusUiState> = _uiState.asStateFlow()

    init {
        restoreSession()
    }

    private fun restoreSession() {
        val saved = store.loadSession()
        if (saved != null) {
            onAuthenticated(saved)
        } else if (!repository.isSupabaseConfigured) {
            // In demo mode before local.properties is filled, enter workspace directly
            _uiState.update {
                it.copy(
                    isLoggedIn = true,
                    isDemoMode = true,
                    profile = DemoData.bootstrap.profile,
                    categories = DemoData.bootstrap.categories,
                    apps = DemoData.bootstrap.apps
                )
            }
        }
    }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            val result = repository.signInWithPassword(email, password)
            result.onSuccess { session ->
                store.saveSession(session)
                onAuthenticated(session)
            }.onFailure { err ->
                _uiState.update {
                    it.copy(isLoading = false, errorMessage = err.message ?: "登录失败")
                }
            }
        }
    }

    fun unlockWithBiometric() {
        val saved = store.loadSession()
        if (saved != null) {
            onAuthenticated(saved)
        } else {
            _uiState.update {
                it.copy(isLoggedIn = true, toastMessage = "生物识别验证通过，已恢复统一会话")
            }
        }
    }

    private fun onAuthenticated(session: AuthSession) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoggedIn = true,
                    isLoading = true,
                    currentAccessToken = session.accessToken
                )
            }

            val bootstrapRes = repository.fetchBootstrap(session.accessToken)
            bootstrapRes.onSuccess { data ->
                if (repository.isSupabaseConfigured) {
                    CookieSyncManager.syncSupabaseSession(
                        supabaseUrl = BuildConfig.SUPABASE_URL,
                        cookieDomain = data.cookieDomain,
                        session = session
                    )
                }
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        isDemoMode = data.isDemoMode,
                        cookieDomain = data.cookieDomain,
                        profile = data.profile,
                        categories = data.categories.sortedBy { c -> c.sortOrder },
                        apps = data.apps,
                        toastMessage = "已同步 ${data.cookieDomain} 同域免登会话"
                    )
                }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        toastMessage = err.message ?: "拉取云端配置失败，使用本地缓存"
                    )
                }
            }
        }
    }

    fun refreshWorkspace() {
        val token = _uiState.value.currentAccessToken
        if (token.isNotBlank()) {
            val saved = store.loadSession()
            if (saved != null) onAuthenticated(saved)
        } else {
            showToast("已是最新应用配置")
        }
    }

    fun signOut() {
        viewModelScope.launch {
            val token = _uiState.value.currentAccessToken
            if (token.isNotBlank()) {
                repository.signOutRemote(token)
            }
            store.clearSession()
            CookieSyncManager.clearAllSessionCookies(
                BuildConfig.SUPABASE_URL,
                _uiState.value.cookieDomain
            )
            _uiState.update {
                it.copy(
                    isLoggedIn = false,
                    activeWebViewApp = null,
                    currentAccessToken = "",
                    toastMessage = "已退出登录并清理主域 Cookie"
                )
            }
        }
    }

    fun selectTab(tab: MainTab) = _uiState.update { it.copy(currentTab = tab) }
    fun selectCategory(id: String) = _uiState.update { it.copy(selectedCategoryId = id) }
    fun updateSearch(q: String) = _uiState.update { it.copy(searchQuery = q) }
    fun openWebView(app: IntegratedApp) = _uiState.update { it.copy(activeWebViewApp = app) }
    fun closeWebView() = _uiState.update { it.copy(activeWebViewApp = null) }

    fun toggleDarkTheme() {
        val next = !_uiState.value.darkTheme
        store.setDarkTheme(next)
        _uiState.update { it.copy(darkTheme = next) }
    }

    fun toggleBiometric() {
        val next = !_uiState.value.biometricEnabled
        store.setBiometricEnabled(next)
        _uiState.update {
            it.copy(
                biometricEnabled = next,
                toastMessage = if (next) "已开启生物识别应用锁" else "已关闭生物识别应用锁"
            )
        }
    }

    fun toggleAppEnabled(appId: String) {
        _uiState.update { state ->
            state.copy(
                apps = state.apps.map {
                    if (it.id == appId) it.copy(isEnabled = !it.isEnabled) else it
                }
            )
        }
    }

    fun addQuickApp(name: String, url: String, authMode: String) {
        val newApp = IntegratedApp(
            id = "app-${System.currentTimeMillis()}",
            categoryId = _uiState.value.categories.firstOrNull()?.id,
            name = name.trim(),
            description = "移动端快捷集成的 Web 应用",
            url = url.trim(),
            icon = "sparkles",
            accentColor = "#4f46e5",
            authMode = authMode,
            androidConfig = AndroidAppConfig(
                showToolbar = true,
                pullToRefresh = true,
                enableJsBridge = authMode == "webview_bridge"
            ),
            isPinned = true,
            isEnabled = true
        )
        _uiState.update {
            it.copy(
                apps = listOf(newApp) + it.apps,
                currentTab = MainTab.APPS,
                toastMessage = "已添加「${newApp.name}」"
            )
        }
    }

    fun clearWebViewCache() {
        CookieSyncManager.clearWebViewStorage()
        showToast("已清理所有 WebView 静态缓存（保留登录态）")
    }

    fun showToast(msg: String) = _uiState.update { it.copy(toastMessage = msg) }
    fun clearToast() = _uiState.update { it.copy(toastMessage = null) }
}
