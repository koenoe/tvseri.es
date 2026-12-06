import SwiftUI

/// One meta fact: a 13 pt SF Symbol at the text's weight (DESIGN.md,
/// Icons), 6 pt, then its words in `meta` white/60. Facts sit 16 apart in a
/// `MetaRow` (one line) or a `FlowLayout` (wrapping).
struct MetaItem: View {
    let text: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)
    /// The words alone in an accent, the icon keeping `color`: Home's pink
    /// premiere words ("Series premiere · Dec 1"), as the boards draw them.
    var wordsColor: Color?

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            if let glyph {
                // 13 pt at the meta line's text style, so it scales with it.
                GlyphIcon(glyph: glyph, textStyle: .footnote)
                    .accessibilityHidden(true)
            }
            Text(text)
                .kitFont(.meta)
                .lineLimit(1)
                .foregroundStyle(wordsColor ?? color)
        }
        .foregroundStyle(color)
    }
}
