package __PACKAGE__

import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

val KockersFont: FontFamily = FontFamily.Default

@Immutable
data class KockersType(
    val screen: TextStyle,
    val section: TextStyle,
    val title: TextStyle,
    val cardTitle: TextStyle,
    val body: TextStyle,
    val small: TextStyle,
    val caption: TextStyle,
    val label: TextStyle,
)

private fun style(size: Int, lineHeight: Double, weight: FontWeight, tracking: Double = 0.0) = TextStyle(
    fontFamily = KockersFont,
    fontSize = size.sp,
    lineHeight = lineHeight.em,
    fontWeight = weight,
    letterSpacing = tracking.em,
)

val KockersTypography = KockersType(
    screen = style(42, 1.06, FontWeight.Bold, -0.02),
    section = style(28, 1.1, FontWeight.Bold, -0.02),
    title = style(22, 1.06, FontWeight.Bold, -0.02),
    cardTitle = style(18, 1.2, FontWeight.Bold, -0.015),
    body = style(14, 1.55, FontWeight.Medium),
    small = style(13, 1.4, FontWeight.Medium),
    caption = style(12, 1.35, FontWeight.Medium),
    label = style(14, 1.2, FontWeight.Bold),
)
