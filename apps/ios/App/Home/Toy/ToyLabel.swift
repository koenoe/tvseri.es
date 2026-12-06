import SwiftUI

/// A toy's own label ("Connected by", "What's on"): the boards'
/// `k-meta-item k-overline k-c-60`, its 14 pt icon 6 from the overline words.
struct ToyLabel: View {
    let icon: Glyph
    let title: String

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            GlyphIcon(glyph: icon, textStyle: .subheadline)
                .accessibilityHidden(true)
            Text(verbatim: title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
