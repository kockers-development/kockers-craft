package __PACKAGE__

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp

@Composable
fun KChip(
    text: String,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
    onClick: (() -> Unit)? = null,
    leading: (@Composable () -> Unit)? = null,
) {
    val colors = KockersTheme.colors
    val sizes = KockersTheme.sizes
    val container = if (selected) colors.accent else colors.raised
    val content = if (selected) colors.onAccent else colors.fg
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) KockersMotion.PRESS_SCALE else 1f,
        animationSpec = tween(KockersMotion.PRESS_MS),
        label = "k-chip-press",
    )
    val toggle = if (onClick != null) {
        Modifier.toggleable(
            value = selected,
            interactionSource = interaction,
            indication = LocalIndication.current,
            role = Role.Checkbox,
            onValueChange = { onClick() },
        )
    } else {
        Modifier
    }
    Box(
        modifier = (if (onClick != null) modifier.minimumInteractiveComponentSize() else modifier)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .height(sizes.chip)
            .clip(KockersTheme.shapes.chip)
            .background(container)
            .then(toggle)
            .padding(horizontal = sizes.chipPadding),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (leading != null) {
                CompositionLocalProvider(LocalContentColor provides content) { leading() }
            }
            Text(text = text, style = KockersTheme.type.label.pill(), color = content, maxLines = 1)
        }
    }
}
