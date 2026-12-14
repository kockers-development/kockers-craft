package __PACKAGE__

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.dp

@Immutable
data class KockersShapes(
    val control: Shape,
    val field: Shape,
    val chip: Shape,
    val inner: Shape,
    val card: Shape,
    val dialog: Shape,
)

val KockersShapeSet = KockersShapes(
    control = CircleShape,
    field = RoundedCornerShape(12.dp),
    chip = RoundedCornerShape(8.dp),
    inner = RoundedCornerShape(16.dp),
    card = RoundedCornerShape(12.dp),
    dialog = RoundedCornerShape(28.dp),
)
