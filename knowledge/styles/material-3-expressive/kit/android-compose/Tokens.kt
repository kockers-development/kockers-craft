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
    ground = Color(0xFF141318),
    surface = Color(0xFF201F25),
    raised = Color(0xFF35343B),
    pressed = Color(0xFF474552),
    line = Color(0xFF474552),
    fg = Color(0xFFE3E1EA),
    dim = Color(0xFFC7C5D4),
    accent = Color(0xFFCBBEFE),
    onAccent = Color(0xFF3B1B73),
    danger = Color(0xFFFEB4AB),
    onDanger = Color(0xFF690006),
    ok = Color(0xFF79DB91),
    scrim = Color(0x52000000),
    isDark = true,
)

val KockersLight = KockersColors(
    ground = Color(0xFFFAF9FF),
    surface = Color(0xFFEEEDF6),
    raised = Color(0xFFE3E1EA),
    pressed = Color(0xFFC7C5D4),
    line = Color(0xFFC7C5D4),
    fg = Color(0xFF1C1B21),
    dim = Color(0xFF474552),
    accent = Color(0xFF684EA9),
    onAccent = Color(0xFFFFFFFF),
    danger = Color(0xFFBD0F19),
    onDanger = Color(0xFFFFFFFF),
    ok = Color(0xFF006D30),
    scrim = Color(0x52000000),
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
    field = 56.dp,
    chip = 32.dp,
    touch = 48.dp,
    buttonPadding = 16.dp,
    fieldPadding = 16.dp,
    chipPadding = 16.dp,
    cardPadding = 16.dp,
    dialogPadding = 24.dp,
    dialogWidth = 560.dp,
    gap = 16.dp,
    inline = 8.dp,
)

object KockersMotion {
    const val PRESS_MS = 150
    const val HOVER_MS = 200
    const val IN_MS = 350
    const val PRESS_SCALE = 0.96f
    const val DISABLED_ALPHA = 0.38f
}
