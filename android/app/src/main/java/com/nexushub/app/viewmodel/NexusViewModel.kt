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
    val hasSavedSession: Boolean = false,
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
    val profile: UserProfile = UserProfile(displayName = "", email = "", role = "member"),
    val categories: List<AppCategory> = emptyList(),
    val apps: List<IntegratedApp> = emptyList(),
    val activeWebViewApp: IntegratedApp? = null,
    val currentAccessToken: String = ""
) {
    val isAdmin: Boolean
        get() = profile.isAdmin

    val visibleAppsForLauncher: List<IntegratedApp>
        get() {
            val enabledMobile = apps.filter { it.isEnabled && it.platforms.contains("android") }
            if (isAdmin || !isDemoMode) return enabledMobile
            // Demo mode member preview: show only public apps + demo-granted restricted apps
            return enabledMobile.filter {
                it.accessScope == "all" || DemoData.demoGrantedRestrictedAppIds.contains(it.id)
            }
        }
}

class NexusViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    private val repository = NexusRepository()

    private val _uiState = MutableStateFlow(
        NexusUiState(
            hasSavedSession = store.loadSession() != null,
            isDemoMode = !repository.isSupabaseConfigured,
            isLoading = repository.isSupabaseConfigured && store.loadSession() != null && !store.isBiometricEnabled(),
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
            if (store.isBiometricEnabled()) {
                // Require biometric verification on app launch when lock is enabled
                _uiState.update {
                    it.copy(
                        isLoggedIn = false,
                        hasSavedSession = true,
                        isLoading = false
                    )
                }
            } else {
                onAuthenticated(saved)
            }
        } else if (!repository.isSupabaseConfigured) {
            // In demo mode before local.properties is filled, enter workspace directly
            _uiState.update {
                it.copy(
                    isLoggedIn = true,
                    hasSavedSession = false,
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
                _uiState.update { it.copy(hasSavedSession = true) }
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
                it.copy(
                    isLoggedIn = false,
                    hasSavedSession = false,
                    toastMessage = "尚未登录账号，请先使用邮箱密码登录"
                )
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
                _uiState.update { state ->
                    val nextTab = if (!data.profile.isAdmin && state.currentTab == MainTab.MANAGE) {
                        MainTab.APPS
                    } else {
                        state.currentTab
                    }
                    state.copy(
                        isLoading = false,
                        isDemoMode = data.isDemoMode,
                        cookieDomain = data.cookieDomain,
                        profile = data.profile,
                        currentTab = nextTab,
                        categories = data.categories.sortedBy { c -> c.sortOrder },
                        apps = data.apps,
                        toastMessage = "已同步 ${data.cookieDomain} 同域免登会话（${data.profile.roleLabel}）"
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
                    hasSavedSession = false,
                    isLoading = false,
                    currentTab = MainTab.APPS,
                    selectedCategoryId = "all",
                    searchQuery = "",
                    profile = UserProfile(displayName = "", email = "", role = "member"),
                    categories = emptyList(),
                    apps = emptyList(),
                    activeWebViewApp = null,
                    currentAccessToken = "",
                    toastMessage = "已退出登录并清理主域 Cookie"
                )
            }
        }
    }

    fun selectTab(tab: MainTab) {
        if (tab == MainTab.MANAGE && !_uiState.value.isAdmin) {
            showToast("权限不足：仅管理员可管理应用")
            return
        }
        _uiState.update { it.copy(currentTab = tab) }
    }

    fun selectCategory(id: String) = _uiState.update { it.copy(selectedCategoryId = id) }
    fun updateSearch(q: String) = _uiState.update { it.copy(searchQuery = q) }
    fun openWebView(app: IntegratedApp) = _uiState.update { it.copy(activeWebViewApp = app) }
    fun closeWebView() = _uiState.update { it.copy(activeWebViewApp = null) }

    fun toggleDemoRole() {
        val state = _uiState.value
        if (!state.isDemoMode) return
        val nextRole = if (state.isAdmin) "member" else "owner"
        val nextProfile = if (nextRole == "member") {
            state.profile.copy(
                id = "demo-user-002",
                displayName = "Lin Studio",
                email = "lin@nexushub.dev",
                role = "member"
            )
        } else {
            DemoData.bootstrap.profile
        }
        _uiState.update {
            it.copy(
                profile = nextProfile,
                currentTab = if (nextRole == "member" && it.currentTab == MainTab.MANAGE) {
                    MainTab.APPS
                } else {
                    it.currentTab
                },
                selectedCategoryId = "all",
                toastMessage = "演示身份已切换为：${nextProfile.roleLabel}"
            )
        }
    }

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
        val state = _uiState.value
        if (!state.isAdmin) {
            showToast("权限不足：仅管理员可修改应用状态")
            return
        }
        val target = state.apps.find { it.id == appId } ?: return
        val nextEnabled = !target.isEnabled

        _uiState.update { s ->
            s.copy(
                apps = s.apps.map { if (it.id == appId) it.copy(isEnabled = nextEnabled) else it }
            )
        }

        if (repository.isSupabaseConfigured && state.currentAccessToken.isNotBlank()) {
            viewModelScope.launch {
                repository.patchApp(state.currentAccessToken, appId, isEnabled = nextEnabled)
                    .onSuccess { updated ->
                        _uiState.update { s ->
                            s.copy(
                                apps = s.apps.map { if (it.id == appId) updated else it },
                                toastMessage = "应用状态已同步云端"
                            )
                        }
                    }
                    .onFailure { err ->
                        _uiState.update { s ->
                            s.copy(
                                apps = s.apps.map { if (it.id == appId) target else it },
                                toastMessage = err.message ?: "同步失败"
                            )
                        }
                    }
            }
        }
    }

    fun toggleAppAccessScope(appId: String) {
        val state = _uiState.value
        if (!state.isAdmin) {
            showToast("权限不足：仅管理员可调整应用访问范围")
            return
        }
        val target = state.apps.find { it.id == appId } ?: return
        val nextScope = if (target.accessScope == "all") "restricted" else "all"

        _uiState.update { s ->
            s.copy(
                apps = s.apps.map { if (it.id == appId) it.copy(accessScope = nextScope) else it },
                toastMessage = "已设为「${if (nextScope == "all") "全员可见" else "仅授权可见"}」"
            )
        }

        if (repository.isSupabaseConfigured && state.currentAccessToken.isNotBlank()) {
            viewModelScope.launch {
                repository.patchApp(state.currentAccessToken, appId, accessScope = nextScope)
                    .onSuccess { updated ->
                        _uiState.update { s ->
                            s.copy(apps = s.apps.map { if (it.id == appId) updated else it })
                        }
                    }
                    .onFailure { err ->
                        _uiState.update { s ->
                            s.copy(
                                apps = s.apps.map { if (it.id == appId) target else it },
                                toastMessage = err.message ?: "更新访问权限失败"
                            )
                        }
                    }
            }
        }
    }

    fun addQuickApp(name: String, url: String, authMode: String, accessScope: String = "restricted") {
        val state = _uiState.value
        if (!state.isAdmin) {
            showToast("权限不足：仅管理员可添加应用")
            return
        }

        if (repository.isSupabaseConfigured && state.currentAccessToken.isNotBlank()) {
            viewModelScope.launch {
                val res = repository.createApp(
                    accessToken = state.currentAccessToken,
                    name = name,
                    url = url,
                    authMode = authMode,
                    accessScope = accessScope,
                    categoryId = state.categories.firstOrNull()?.id
                )
                res.onSuccess { created ->
                    _uiState.update {
                        it.copy(
                            apps = listOf(created) + it.apps,
                            currentTab = MainTab.APPS,
                            toastMessage = "已添加「${created.name}」并同步云端"
                        )
                    }
                }.onFailure { err ->
                    showToast(err.message ?: "添加应用失败")
                }
            }
            return
        }

        val newApp = IntegratedApp(
            id = "app-${System.currentTimeMillis()}",
            categoryId = state.categories.firstOrNull()?.id,
            name = name.trim(),
            description = "移动端快捷集成的 Web 应用",
            url = url.trim(),
            icon = "sparkles",
            accentColor = "#4f46e5",
            authMode = authMode,
            accessScope = accessScope,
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
