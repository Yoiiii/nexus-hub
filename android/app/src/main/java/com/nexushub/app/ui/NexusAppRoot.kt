package com.nexushub.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nexushub.app.ui.screens.AppsHomeScreen
import com.nexushub.app.ui.screens.LoginScreen
import com.nexushub.app.ui.screens.ManageAppsScreen
import com.nexushub.app.ui.screens.ProfileScreen
import com.nexushub.app.ui.theme.NexusHubTheme
import com.nexushub.app.viewmodel.MainTab
import com.nexushub.app.viewmodel.NexusViewModel
import com.nexushub.app.webview.WebViewContainerScreen

@Composable
fun NexusAppRoot(vm: NexusViewModel = viewModel()) {
    val state by vm.uiState.collectAsState()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.toastMessage) {
        val msg = state.toastMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            vm.clearToast()
        }
    }

    NexusHubTheme(darkTheme = state.darkTheme) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(MaterialTheme.colorScheme.background)
        ) {
            if (!state.isLoggedIn) {
                LoginScreen(
                    isLoading = state.isLoading,
                    isDemoMode = state.isDemoMode,
                    hasSavedSession = state.hasSavedSession,
                    errorMessage = state.errorMessage,
                    biometricEnabled = state.biometricEnabled,
                    onSignIn = vm::signIn,
                    onBiometricSuccess = vm::unlockWithBiometric,
                    onToast = vm::showToast
                )
            } else {
                // Main Shell (3 Tabs for Admins, 2 Tabs for Regular Members)
                val effectiveTab =
                    if (state.currentTab == MainTab.MANAGE && !state.isAdmin) MainTab.APPS else state.currentTab

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                ) {
                    when (effectiveTab) {
                        MainTab.APPS -> AppsHomeScreen(
                            cookieDomain = state.cookieDomain,
                            isAdmin = state.isAdmin,
                            isLoading = state.isLoading,
                            darkTheme = state.darkTheme,
                            searchQuery = state.searchQuery,
                            selectedCategoryId = state.selectedCategoryId,
                            categories = state.categories,
                            apps = state.visibleAppsForLauncher,
                            onSearchChange = vm::updateSearch,
                            onCategorySelect = vm::selectCategory,
                            onToggleTheme = vm::toggleDarkTheme,
                            onRefresh = vm::refreshWorkspace,
                            onOpenApp = vm::openWebView
                        )
                        MainTab.MANAGE -> ManageAppsScreen(
                            apps = state.apps,
                            onToggleEnabled = vm::toggleAppEnabled,
                            onToggleAccessScope = vm::toggleAppAccessScope,
                            onAddApp = vm::addQuickApp
                        )
                        MainTab.PROFILE -> ProfileScreen(
                            profile = state.profile,
                            cookieDomain = state.cookieDomain,
                            isDemoMode = state.isDemoMode,
                            darkTheme = state.darkTheme,
                            biometricEnabled = state.biometricEnabled,
                            onToggleDemoRole = vm::toggleDemoRole,
                            onToggleDarkTheme = vm::toggleDarkTheme,
                            onToggleBiometric = vm::toggleBiometric,
                            onClearCache = vm::clearWebViewCache,
                            onSignOut = vm::signOut
                        )
                    }

                    // Floating Minimalist Bottom Dock
                    FloatingBottomDock(
                        currentTab = effectiveTab,
                        isAdmin = state.isAdmin,
                        onSelect = vm::selectTab,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .navigationBarsPadding()
                            .padding(horizontal = 18.dp, vertical = 12.dp)
                    )
                }

                // Fullscreen Native WebView Overlay when an App is Opened
                state.activeWebViewApp?.let { activeApp ->
                    WebViewContainerScreen(
                        app = activeApp,
                        cookieDomain = state.cookieDomain,
                        accessToken = state.currentAccessToken,
                        profile = state.profile,
                        darkTheme = state.darkTheme,
                        onClose = vm::closeWebView,
                        onToast = vm::showToast
                    )
                }
            }

            SnackbarHost(
                hostState = snackbarHostState,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 84.dp)
            )
        }
    }
}

@Composable
private fun FloatingBottomDock(
    currentTab: MainTab,
    isAdmin: Boolean,
    onSelect: (MainTab) -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .height(62.dp)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(22.dp)),
        shape = RoundedCornerShape(22.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.94f),
        shadowElevation = 10.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(5.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            DockItem(
                label = "应用",
                icon = Icons.Rounded.GridView,
                selected = currentTab == MainTab.APPS,
                onClick = { onSelect(MainTab.APPS) },
                modifier = Modifier.weight(1f)
            )
            if (isAdmin) {
                DockItem(
                    label = "管理",
                    icon = Icons.Rounded.Layers,
                    selected = currentTab == MainTab.MANAGE,
                    onClick = { onSelect(MainTab.MANAGE) },
                    modifier = Modifier.weight(1f)
                )
            }
            DockItem(
                label = "我的",
                icon = Icons.Rounded.Person,
                selected = currentTab == MainTab.PROFILE,
                onClick = { onSelect(MainTab.PROFILE) },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun DockItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bg = if (selected) MaterialTheme.colorScheme.surfaceVariant else MaterialTheme.colorScheme.surface.copy(alpha = 0f)
    val fg = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant

    Column(
        modifier = modifier
            .fillMaxSize()
            .clip(RoundedCornerShape(17.dp))
            .background(bg)
            .clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(19.dp))
        Text(
            text = label,
            fontSize = 10.5.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
            color = fg
        )
    }
}
