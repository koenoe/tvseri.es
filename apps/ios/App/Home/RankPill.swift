import Core
import SwiftUI

/// "#1 trending this week" (the boards' `k-rank`, the web's label `Badge`):
/// a 24 pt capsule outlined 1 pt white/20, the trending symbol at 12 pt
/// 6 from 13 pt tabular words, white/60, 10 in at the sides.
struct RankPill: View {
    let text: String

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            // The board's 12 pt trending mark, scaling with the caption style.
            GlyphIcon(glyph: .trending12, textStyle: .caption)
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
