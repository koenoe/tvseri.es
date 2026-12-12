import Core
import SwiftUI

/// Discover's name, its line and the meta line under it (the web's
/// `HubTitle`): "Streaming in the United Kingdom" (the device's region,
/// white/80) and "Updated Dec 10" (the day the rows were picked, white/60),
/// wrapping onto two lines where one can't hold them.
struct DiscoverHeader: View {
    let discover: Discover

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(verbatim: discover.title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
                .unredacted()
            Text(verbatim: discover.subtitle)
                .kitFont(wide ? .body : .bodySm)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
                // `max-w-130`
                .frame(maxWidth: 520, alignment: .leading)
                // Name and line are the page's own: drawn while it loads, as the web's.
                .unredacted()
            FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s6) {
                if !discover.region.isEmpty {
                    fact(discover.region, glyph: .globe13, opacity: 0.8, wide: wide)
                }
                if !discover.updated.isEmpty {
                    fact(discover.updated, glyph: .calendar13, opacity: 0.6, wide: wide)
                }
            }
            .frame(minHeight: 24, alignment: .leading)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .recordsSnapshotFrame("discover-title")
    }

    /// The web's `MetaRow` at meta, body-sm open wide.
    private func fact(_ text: String, glyph: Glyph, opacity: Double, wide: Bool) -> some View {
        HStack(spacing: Spacing.iconGap) {
            GlyphIcon(glyph: glyph, size: 13, textStyle: .footnote)
                .accessibilityHidden(true)
            Text(verbatim: text)
                .kitFont(wide ? .bodySm : .meta)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(opacity))
    }
}
