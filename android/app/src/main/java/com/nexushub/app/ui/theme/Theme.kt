package com.nexushub.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val NexusLightColors = lightColorScheme(
    primary = Color(0xFF4F46E5),
    onPrimary = Color.White,
    secondary = Color(0xFF111318),
    onSecondary = Color.White,
    background = Color(0xFFF5F6F8),
    onBackground = Color(0xFF0B0D12),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0B0D12),
    surfaceVariant = Color(0xFFECEEF3),
    onSurfaceVariant = Color(0xFF64748B),
    outline = Color(0x1F0F172A),
    outlineVariant = Color(0x140F172A),
    error = Color(0xFFEF4444)
)

private val NexusDarkColors = darkColorScheme(
    primary = Color(0xFF818CF8),
    onPrimary = Color(0xFF090B10),
    secondary = Color(0xFFF8FAFC),
    onSecondary = Color(0xFF090B10),
    background = Color(0xFF07080B),
    onBackground = Color(0xFFF8FAFC),
    surface = Color(0xFF111319),
    onSurface = Color(0xFFF8FAFC),
    surfaceVariant = Color(0xFF1A1D26),
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = Color(0x28FFFFFF),
    outlineVariant = Color(0x16FFFFFF),
    error = Color(0xFFF87171)
)

@Composable
fun NexusHubTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) NexusDarkColors else NexusLightColors,
        content = content
    )
}
