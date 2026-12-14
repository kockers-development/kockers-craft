package __PACKAGE__

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role

@Composable
fun KCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val surface = modifier
        .clip(KockersTheme.shapes.card)
        .background(KockersTheme.colors.surface)
    Column(
        modifier = (if (onClick != null) surface.clickable(role = Role.Button, onClick = onClick) else surface)
            .padding(KockersTheme.sizes.cardPadding),
        verticalArrangement = Arrangement.spacedBy(KockersTheme.sizes.gap),
        content = content,
    )
}
