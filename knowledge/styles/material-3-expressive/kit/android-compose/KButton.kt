package __PACKAGE__

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow

enum class KButtonKind { Primary, Secondary, Ghost, Danger }

@Composable
fun KButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    kind: KButtonKind = KButtonKind.Primary,
    enabled: Boolean = true,
    leading: (@Composable () -> Unit)? = null,
) {
    val colors = KockersTheme.colors
    val sizes = KockersTheme.sizes
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) KockersMotion.PRESS_SCALE else 1f,
        animationSpec = tween(KockersMotion.PRESS_MS),
        label = "k-button-press",
    )
    val (container, content) = when (kind) {
        KButtonKind.Primary -> colors.accent to colors.onAccent
        KButtonKind.Secondary -> colors.raised to colors.fg
        KButtonKind.Ghost -> Color.Transparent to colors.fg
        KButtonKind.Danger -> colors.danger to colors.onDanger
    }
    Box(
        modifier = modifier
            .minimumInteractiveComponentSize()
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
                alpha = if (enabled) 1f else KockersMotion.DISABLED_ALPHA
            }
            .heightIn(min = sizes.button)
            .clip(KockersTheme.shapes.control)
            .background(container)
            .clickable(
                interactionSource = interaction,
                indication = LocalIndication.current,
                enabled = enabled,
                role = Role.Button,
                onClick = onClick,
            )
            .padding(horizontal = sizes.buttonPadding),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(sizes.inline),
        ) {
            if (leading != null) {
                CompositionLocalProvider(LocalContentColor provides content) { leading() }
            }
            Text(
                text = text,
                style = KockersTheme.type.label.pill(),
                color = content,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
