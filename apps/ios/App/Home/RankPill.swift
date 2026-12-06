import Core
import SwiftUI

/// "#1 trending this week" (the boards' `k-rank`, the web's label `Badge`):
/// a 24 pt capsule outlined 1 pt white/20, the 12 pt trending icon 6 from
/// 13 pt tabular words, white/60, 10 in at the sides.
struct RankPill: View {
    let text: String


    var body: some View {
        HStack(spacing: Spacing.s6) {
            GlyphIcon(glyph: .trending13)
                .accessibilityHidden(true)
            Text(text)
                .kitFont(.meta)
                .monospacedDigit()
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
        // `k-rank`'s own 10, off the spacing scale, as the web's Badge.
        .padding(.horizontal, 10)
        .frame(height: Spacing.s24)
        .overlay(Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 1))
    }
}
