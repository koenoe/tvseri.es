import Core
import SwiftUI

/// "#1 trending this week": a 24 pt outlined pill, the web's rank chip.
struct RankPill: View {
    let text: String

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: Spacing.s6) {
            Image(Glyph.trending13.image(bold: legibility == .bold))
                .accessibilityHidden(true)
            Text(text)
                .kitFont(.meta)
                .monospacedDigit()
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
        .padding(.horizontal, 10)
        .frame(height: 24)
        .overlay(Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 1))
    }
}
