import SwiftUI

/// One meta fact: a 13 pt line icon (the web's set), 6 pt, then its words in
/// `meta` white/60 (DESIGN.md, Meta items). Facts sit 16 apart in a
/// `MetaRow` (one line) or a `FlowLayout` (wrapping).
struct MetaItem: View {
    let text: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)
    /// The words alone in an accent, the icon keeping `color`: Home's pink
    /// premiere words ("Series premiere · Dec 1"), as the boards draw them.
    var wordsColor: Color?

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            if let glyph {
                Image(glyph.image(bold: legibility == .bold))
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
