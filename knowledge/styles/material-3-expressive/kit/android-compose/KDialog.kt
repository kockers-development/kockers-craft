package __PACKAGE__

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog

@Composable
fun KDialog(
    title: String,
    confirmText: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    dismissText: String? = null,
    danger: Boolean = false,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val colors = KockersTheme.colors
    val sizes = KockersTheme.sizes
    val shape = KockersTheme.shapes.dialog
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = modifier
                .widthIn(max = sizes.dialogWidth)
                .clip(shape)
                .background(colors.surface)
                .border(1.dp, colors.line, shape)
                .padding(sizes.dialogPadding),
            verticalArrangement = Arrangement.spacedBy(sizes.gap),
        ) {
            Text(text = title, style = KockersTheme.type.title, color = colors.fg)
            content?.invoke(this)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(sizes.inline, Alignment.End),
            ) {
                if (dismissText != null) {
                    KButton(text = dismissText, onClick = onDismiss, kind = KButtonKind.Ghost)
                }
                KButton(
                    text = confirmText,
                    onClick = onConfirm,
                    kind = if (danger) KButtonKind.Danger else KButtonKind.Primary,
                )
            }
        }
    }
}
