import SwiftUI

/// One meta fact: a 13 pt SF Symbol at the text's weight (DESIGN.md,
/// Icons), 6 pt, then its words in `meta` white/60. Facts sit 16 apart in a
/// `MetaRow` (one line) or a `FlowLayout` (wrapping).
struct MetaItem: View {
    let text: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)
    var weight: Font.Weight? = nil
    /// The web's own line box where a place sets one (the countdown's 18).
    var lineHeight: CGFloat? = nil

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            if let glyph {
                // Always 13 pt at the meta line's text style, even for glyphs
                // whose natural asset is larger (e.g. `.tv16` for networks).
                GlyphIcon(glyph: glyph, size: 13, textStyle: .footnote, weight: weight ?? .regular)
                    .accessibilityHidden(true)
            }
            Text(text)
                .kitFont(.meta, weight: weight, lineHeight: lineHeight)
                .lineLimit(1)
        }
        .foregroundStyle(color)
    }
}
