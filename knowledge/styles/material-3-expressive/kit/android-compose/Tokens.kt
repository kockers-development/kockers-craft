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
    ground = Color(0xFF131218),
    surface = Color(0xFF1F1D26),
    raised = Color(0xFF353140),
    pressed = Color(0xFF494554),
    line = Color(0xFF494554),
    fg = Color(0xFFE8E3EF),
    dim = Color(0xFFCBC4D6),
    accent = Color(0xFFCFBCFF),
    onAccent = Color(0xFF361E73),
    danger = Color(0xFFFFB4AB),
    onDanger = Color(0xFF690005),
    ok = Color(0xFF7ADC9A),
    scrim = Color(0x52000000),
    isDark = true,
)

val KockersLight = KockersColors(
    ground = Color(0xFFFAF8FF),
    surface = Color(0xFFF0ECF7),
    raised = Color(0xFFDFD8EA),
    pressed = Color(0xFFCAC4D4),
    line = Color(0xFFCAC4D4),
    fg = Color(0xFF1C1B22),
    dim = Color(0xFF494554),
    accent = Color(0xFF654EA3),
    onAccent = Color(0xFFFFFFFF),
    danger = Color(0xFFB3261E),
    onDanger = Color(0xFFFFFFFF),
    ok = Color(0xFF1E7A45),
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
    buttonPadding = 24.dp,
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
