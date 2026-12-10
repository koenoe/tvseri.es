import SwiftUI

/// The ruler over a row of doors (the web's `Ruler`): a 22 pt stretch with
/// a white/22 line along its foot and a 9 pt tick where it starts, its label
/// 8 in and 5 up. A `join`ed stretch runs on through the gap to the next,
/// so the row reads as one line; `off` drops line and tick (Duration's
/// ended series, which sit apart). `end` sits at the line's far end.
struct HubRuler<End: View>: View {
    let label: String
    var leading: Glyph?
    var join: CGFloat = 0
    var off = false
    @ViewBuilder var end: End

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            if !off {
                Rectangle()
                    .fill(.white.opacity(0.22))
                    .frame(height: 1)
                    .padding(.trailing, -join)
                Rectangle()
                    .fill(.white.opacity(0.55))
                    .frame(width: 1, height: 9)
                    .offset(y: 1)
            }
            HStack(spacing: Spacing.iconGap) {
                if let leading {
                    GlyphIcon(glyph: leading, size: 12, textStyle: .caption)
                }
                Text(verbatim: label)
                    .kitFont(.caption, weight: .medium, size: 12, lineHeight: 16)
                    .lineLimit(1)
                    .fixedSize()
            }
            .foregroundStyle(.white.opacity(0.72))
            .padding(.leading, off ? 0 : 8)
            .padding(.bottom, 5)
        }
        .frame(maxWidth: .infinity, minHeight: 22, maxHeight: 22, alignment: .bottomLeading)
        .overlay(alignment: .bottomTrailing) { end }
        .padding(.bottom, Spacing.s8)
        .accessibilityHidden(true)
    }
}

extension HubRuler where End == EmptyView {
    init(label: String, leading: Glyph? = nil, join: CGFloat = 0, off: Bool = false) {
        self.init(label: label, leading: leading, join: join, off: off) { EmptyView() }
    }
}
