package __PACKAGE__

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.LineHeightStyle

private val LocalKockersColors = staticCompositionLocalOf { KockersLight }
private val LocalKockersType = staticCompositionLocalOf { KockersTypography }
private val LocalKockersShapes = staticCompositionLocalOf { KockersShapeSet }
private val LocalKockersSizes = staticCompositionLocalOf { KockersSizeSet }

object KockersTheme {
    val colors: KockersColors
        @Composable @ReadOnlyComposable get() = LocalKockersColors.current
    val type: KockersType
        @Composable @ReadOnlyComposable get() = LocalKockersType.current
    val shapes: KockersShapes
        @Composable @ReadOnlyComposable get() = LocalKockersShapes.current
    val sizes: KockersSizes
        @Composable @ReadOnlyComposable get() = LocalKockersSizes.current
}

@Composable
fun KockersTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colors = if (darkTheme) KockersDark else KockersLight
    CompositionLocalProvider(
        LocalKockersColors provides colors,
        LocalKockersType provides KockersTypography,
        LocalKockersShapes provides KockersShapeSet,
        LocalKockersSizes provides KockersSizeSet,
    ) {
        MaterialTheme(
            colorScheme = colors.toColorScheme(),
            typography = KockersTypography.toMaterial(),
            content = content,
        )
    }
}

fun TextStyle.pill(): TextStyle = copy(
    platformStyle = PlatformTextStyle(includeFontPadding = false),
    lineHeightStyle = LineHeightStyle(
        alignment = LineHeightStyle.Alignment.Center,
        trim = LineHeightStyle.Trim.Both,
    ),
)

private fun KockersColors.toColorScheme(): ColorScheme {
    val base = if (isDark) darkColorScheme() else lightColorScheme()
    return base.copy(
        primary = accent,
        onPrimary = onAccent,
        background = ground,
        onBackground = fg,
        surface = surface,
        onSurface = fg,
        surfaceVariant = raised,
        onSurfaceVariant = dim,
        surfaceContainer = surface,
        surfaceContainerHigh = raised,
        outline = line,
        outlineVariant = line,
        error = danger,
        onError = onDanger,
        scrim = scrim,
    )
}

private fun KockersType.toMaterial(): Typography = Typography(
    headlineLarge = screen,
    headlineSmall = section,
    titleLarge = title,
    titleMedium = cardTitle,
    bodyLarge = body,
    bodyMedium = small,
    bodySmall = caption,
    labelLarge = label,
)
