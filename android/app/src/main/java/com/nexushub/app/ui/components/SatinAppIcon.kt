package com.nexushub.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.ShowChart
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

private fun gradientPairFor(hex: String): Pair<Color, Color> = when (hex.lowercase()) {
    "#4f46e5" -> Color(0xFF6366F1) to Color(0xFF4338CA)
    "#7c3aed" -> Color(0xFF8B5CF6) to Color(0xFF6D28D9)
    "#0284c7" -> Color(0xFF38BDF8) to Color(0xFF0369A1)
    "#059669" -> Color(0xFF34D399) to Color(0xFF047857)
    "#0d9488" -> Color(0xFF2DD4BF) to Color(0xFF0F766E)
    "#ea580c" -> Color(0xFFFB923C) to Color(0xFFC2410C)
    "#e11d48" -> Color(0xFFFB7185) to Color(0xFFBE123C)
    "#3f3f46" -> Color(0xFF52525B) to Color(0xFF27272A)
    else -> Color(0xFF6366F1) to Color(0xFF4338CA)
}

private fun iconVectorFor(name: String): ImageVector = when (name) {
    "book" -> Icons.Rounded.MenuBook
    "sparkles" -> Icons.Rounded.AutoAwesome
    "chart" -> Icons.Rounded.BarChart
    "activity" -> Icons.Rounded.ShowChart
    "checkCircle" -> Icons.Rounded.CheckCircle
    "bookmark" -> Icons.Rounded.Bookmark
    "server" -> Icons.Rounded.Dns
    "code" -> Icons.Rounded.Code
    else -> Icons.Rounded.Language
}

@Composable
fun SatinAppIcon(
    icon: String,
    accentHex: String,
    size: Dp = 44.dp,
    cornerRadius: Dp = 14.dp
) {
    val (start, end) = gradientPairFor(accentHex)
    val shape = RoundedCornerShape(cornerRadius)

    Box(
        modifier = Modifier
            .size(size)
            .clip(shape)
            .background(Brush.linearGradient(listOf(start, end)))
            .border(0.8.dp, Color.White.copy(alpha = 0.28f), shape),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = iconVectorFor(icon),
            contentDescription = null,
            tint = Color.White,
            modifier = Modifier.size(size * 0.46f)
        )
    }
}
