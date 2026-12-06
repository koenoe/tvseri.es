import Core
import SwiftUI

/// The meta line: year, seasons and genres with the web's icons.
struct SpotlightFacts: View {
    let facts: [String]

    var body: some View {
        HStack(spacing: Spacing.s16) {
            ForEach(Array(facts.prefix(3).enumerated()), id: \.offset) { index, fact in
                MetaItem(text: fact, glyph: Self.glyphs[index])
                    .layoutPriority(index == 2 ? 0 : 1)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private static let glyphs: [Glyph] = [.calendar13, .season13, .tag13]
}
