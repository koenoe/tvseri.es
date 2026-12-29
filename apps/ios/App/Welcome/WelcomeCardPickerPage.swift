import Core
import SwiftUI

/// The card's second page: Back over the glass picker, the episodes
/// (`WelcomeUpToPanel`: Watching's, and a one-season series' "Stopped part
/// way…" on Watched) or Watched's seasons (`WelcomeSeasonStopPanel`).
struct WelcomeCardPickerPage: View {
    let part: SetupPart
    let welcome: Welcome
    let history: SeriesHistory?
    let sizing: Bool
    let historyFailed: Bool
    let room: WelcomeUpToPanel.Room
    let focus: AccessibilityFocusState<WelcomeCardFocus?>.Binding
    /// Watched's seasons offered as answers; the last is "All of it".
    let seasons: [Int]
    @Binding var selectedSeason: Int
    let onBack: () -> Void
    let onRetry: () async -> Void
    let onAnswer: (WelcomeAnswer) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            let back = Text(verbatim: welcome.actions.back)
                .kitFont(.bodySm, weight: .medium)
            if sizing {
                back.padding(.vertical, Spacing.s4)
            } else {
                Button(action: onBack) {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .chevronLeft16, size: 14)
                            .accessibilityHidden(true)
                        back
                    }
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.vertical, Spacing.s4)
                    // 44 pt to touch without moving the line (HIG, hit targets).
                    .contentShape(Rectangle().inset(by: -Spacing.s12))
                }
                .buttonStyle(.plain)
                .accessibilityFocused(focus, equals: .back)
            }

            if WelcomeAnswer.picksEpisode(on: part, seasons: seasons) {
                WelcomeUpToPanel(
                    welcome: welcome,
                    history: history,
                    sizing: sizing,
                    failed: historyFailed,
                    room: room,
                    selectedSeason: $selectedSeason,
                    onRetry: onRetry,
                    onPick: { onAnswer(WelcomeAnswer.episode($0, on: part)) }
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
