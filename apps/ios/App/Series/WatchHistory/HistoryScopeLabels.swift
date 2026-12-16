import SwiftUI

/// The board's `k-borderedbtn k-xs` calendar button, for the whole series
/// and each season: a 32 pt circle, 44 tall to the touch.
struct HistoryDateButtonLabel: View {
    var body: some View {
        GlyphIcon(glyph: .calendar13, size: 15)
            .foregroundStyle(.white)
            .frame(width: 32, height: 32)
            .background(.white.opacity(0.08), in: .circle)
            .overlay {
                Circle().strokeBorder(.white.opacity(0.16), lineWidth: 1)
            }
            .padding(.vertical, 6)
            .contentShape(.rect)
            .padding(.vertical, -6)
    }
}

/// The board's `k-borderedbtn k-xs k-has-icon` Mark / Unmark toggle: the
/// eye (filled once all is watched) and its words in a 32 pt capsule, 44
/// tall to the touch.
struct HistoryScopeToggleLabel: View {
    let watched: Bool
    let text: String
    let font: KitFont

    var body: some View {
        HStack(spacing: Spacing.s6) {
            GlyphIcon(
                systemName: watched ? "eye.fill" : "eye",
                size: 14,
                weight: .medium
            )
            .accessibilityHidden(true)
            Text(text)
                .kitFont(font, weight: .medium)
                .lineLimit(1)
        }
        .foregroundStyle(.white)
        .padding(.leading, 10)
        .padding(.trailing, 14)
        .frame(height: 32)
        .background(.white.opacity(0.08), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1)
        }
        .padding(.vertical, 6)
        .contentShape(.rect)
        .padding(.vertical, -6)
    }
}
