import Core
import SwiftUI

/// The card's second page: Back over the glass picker, Watching's episodes
/// (`WelcomeUpToPanel`) or Watched's seasons (`WelcomeSeasonStopPanel`).
struct WelcomeCardPickerPage: View {
    let part: SetupPart
    let welcome: Welcome
    let history: SeriesHistory?
    let historyFailed: Bool
    let ghostChips: Int
    /// Watched's seasons offered as answers; the last is "All of it".
    let seasons: [Int]
    @Binding var selectedSeason: Int
    let onBack: () -> Void
    let onRetry: () async -> Void
    let onAnswer: (WelcomeAnswer) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Button(action: onBack) {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .chevronLeft16, size: 14)
                        .accessibilityHidden(true)
                    Text(verbatim: welcome.actions.back)
                        .kitFont(.bodySm, weight: .medium)
                }
                .foregroundStyle(.white.opacity(0.8))
                .padding(.vertical, Spacing.s4)
                // 44 pt to touch without moving the line (HIG, hit targets).
                .contentShape(Rectangle().inset(by: -Spacing.s12))
            }
            .buttonStyle(.plain)

            if part == .watching {
                WelcomeUpToPanel(
                    welcome: welcome,
                    history: history,
                    failed: historyFailed,
                    ghostChips: ghostChips,
                    selectedSeason: $selectedSeason,
                    onRetry: onRetry,
                    onPick: { onAnswer(.upTo($0)) }
                )
            } else {
                WelcomeSeasonStopPanel(
                    welcome: welcome,
                    seasons: Array(seasons.dropLast()),
                    onPick: { onAnswer(.season($0)) }
                )
            }
        }
    }
}
