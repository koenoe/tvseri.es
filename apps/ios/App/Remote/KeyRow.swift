import SwiftUI

/// A row of keys in equal columns, 8 apart (`KeyRow.tsx`: three of 101 or
/// two of 156 at the web's 336), all as tall as the tallest
/// (DESIGN.md: side-by-side columns share one height). At accessibility
/// text sizes the keys stack, full width, so no label breaks mid-word in a
/// third of the sheet; the layout changes, the keys stay the same views.
struct KeyRow<Content: View>: View {
    @ViewBuilder let content: Content

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(spacing: Spacing.s8))
            : AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.s8))
        layout {
            content
        }
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .contain)
    }
}
