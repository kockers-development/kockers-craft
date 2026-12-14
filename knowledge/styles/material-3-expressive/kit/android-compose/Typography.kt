package __PACKAGE__

import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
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

private fun style(size: Int, lineHeight: Int, weight: FontWeight, tracking: Double = 0.0) = TextStyle(
    fontFamily = KockersFont,
    fontSize = size.sp,
    lineHeight = lineHeight.sp,
    fontWeight = weight,
    letterSpacing = tracking.sp,
)

val KockersTypography = KockersType(
    screen = style(32, 40, FontWeight.Normal),
    section = style(24, 32, FontWeight.Normal),
    title = style(22, 28, FontWeight.Normal),
    cardTitle = style(16, 24, FontWeight.Medium, 0.15),
    body = style(16, 24, FontWeight.Normal, 0.5),
    small = style(14, 20, FontWeight.Normal, 0.25),
    caption = style(12, 16, FontWeight.Normal, 0.4),
    label = style(14, 20, FontWeight.Medium, 0.1),
)
