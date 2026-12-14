package __PACKAGE__

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

@Immutable
data class KockersColors(
    val ground: Color,
    val surface: Color,
    val raised: Color,
    val pressed: Color,
    val line: Color,
    val fg: Color,
    val dim: Color,
    val accent: Color,
    val onAccent: Color,
    val danger: Color,
    val onDanger: Color,
    val ok: Color,
    val scrim: Color,
    val isDark: Boolean,
)

val KockersDark = KockersColors(
    ground = Color(0xFF141416),
    surface = Color(0xFF1C1C1F),
    raised = Color(0xFF242427),
    pressed = Color(0xFF3C3C3F),
    line = Color(0xFF2E2E33),
    fg = Color(0xFFECECEF),
    dim = Color(0xFFA8A8AF),
    accent = Color(0xFFECECEF),
    onAccent = Color(0xFF141416),
    danger = Color(0xFFFF8A80),
    onDanger = Color(0xFF141416),
    ok = Color(0xFF5FC98A),
    scrim = Color(0xD1141416),
    isDark = true,
)

val KockersLight = KockersColors(
    ground = Color(0xFFF4F4F6),
    surface = Color(0xFFFFFFFF),
    raised = Color(0xFFEBEBEE),
    pressed = Color(0xFFD2D2D5),
    line = Color(0xFFDEDEE2),
    fg = Color(0xFF17171A),
    dim = Color(0xFF56565E),
    accent = Color(0xFF17171A),
    onAccent = Color(0xFFF4F4F6),
    danger = Color(0xFFB3261E),
    onDanger = Color(0xFFFFFFFF),
    ok = Color(0xFF1E7A45),
    scrim = Color(0xD1F4F4F6),
    isDark = false,
)

@Immutable
data class KockersSizes(
    val button: Dp,
    val field: Dp,
    val chip: Dp,
    val touch: Dp,
    val buttonPadding: Dp,
    val fieldPadding: Dp,
    val chipPadding: Dp,
    val cardPadding: Dp,
    val dialogPadding: Dp,
    val dialogWidth: Dp,
    val gap: Dp,
    val inline: Dp,
)

val KockersSizeSet = KockersSizes(
    button = 40.dp,
    field = 48.dp,
    chip = 32.dp,
    touch = 48.dp,
    buttonPadding = 16.dp,
    fieldPadding = 16.dp,
    chipPadding = 12.dp,
    cardPadding = 24.dp,
    dialogPadding = 24.dp,
    dialogWidth = 440.dp,
    gap = 16.dp,
    inline = 8.dp,
)

object KockersMotion {
    const val PRESS_MS = 120
    const val HOVER_MS = 200
    const val IN_MS = 240
    const val PRESS_SCALE = 0.96f
    const val DISABLED_ALPHA = 0.55f
}
