import SwiftUI

/// One meta fact: a 13 pt line icon (the web's set), 6 pt, then its words in
/// `meta` white/60 (TOKENS.md §6, Meta items). Facts sit 16 apart in a
/// `FlowLayout`.
struct MetaItem: View {
    let text: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)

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
        }
        .foregroundStyle(color)
    }
}
