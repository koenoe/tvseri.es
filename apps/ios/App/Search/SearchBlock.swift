import Core
import SwiftUI

/// A block's overline ("SERIES", "PEOPLE") at ground 64%, 12 above its rows.
struct SearchBlock<Content: View>: View {
    let title: LocalizedStringResource
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)
            content
        }
    }
}
