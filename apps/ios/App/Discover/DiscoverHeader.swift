import SwiftUI

/// Discover's name and the web's line under it (`HubTitle`): the page's
/// top closed and held tall, the panel's top open wide.
struct DiscoverHeader: View {
    let title: String
    let subtitle: String
    /// The panel's: the Library menu's 40 pt title (`LibraryMenu`).
    var inPanel = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: title)
                .kitFont(.display, size: inPanel ? 40 : nil, lineHeight: inPanel ? 48 : nil)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            Text(verbatim: subtitle)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .recordsSnapshotFrame("discover-title")
    }
}
