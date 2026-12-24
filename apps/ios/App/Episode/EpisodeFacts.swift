import Artwork
import Core
import SwiftUI

/// The episode's words (`EpisodeFacts.tsx`, the board's left column): the
/// series' logo in its 122 × 20 box (every pose: the bar names only the
/// episode), "Season 4 · Episode 1 of 10", the title, date · length ·
/// rating and the guest stars' faces. Groups sit 16 apart, lines within a
/// group 8.
struct EpisodeFacts: View {
    let series: Series
    let episode: Episode
    let loadingExtras: Bool
    let extrasFailed: Bool

    @Environment(\.windowSize) private var windowSize

    var body: some View {
        // The web's step at 896 (56rem): the Duo open wide. Its `lg` length
        // ladder from 1024 is left out: the Duo's widest pose is 951.
        let large = windowSize.width >= 896
        VStack(alignment: .leading, spacing: Spacing.s16) {
            // No logo (or a failed load), no line, as on the web (`TitleTreatmentLogo`).
            if !series.art.logo.isEmpty {
                LogoMark(url: series.art.logo, slot: .logo, alignment: .leading) {
                    EmptyView()
                }
                .frame(width: 122, height: 20, alignment: .leading)
                .opacity(0.9)
            }
            VStack(alignment: .leading, spacing: Spacing.s8) {
                FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s4) {
                    MetaItem(text: episode.season, glyph: .season13)
                    MetaItem(text: episode.position, glyph: .tag13)
                }
                Text(episode.title)
                    .kitFont(
                        .title1,
                        weight: large ? .bold : .semibold,
                        size: large ? 48 : 24,
                        lineHeight: large ? 48 * 0.96 : 32,
                        tracking: large ? -0.03 : 0
                    )
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
                FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s4) {
                    if !episode.airDateText.isEmpty {
                        MetaItem(text: episode.airDateText, glyph: .calendar13)
                    }
                    if !episode.runtime.isEmpty {
                        MetaItem(text: episode.runtime, glyph: .clock13)
                    }
                    EpisodeRating(rating: loadingExtras ? Episode.Rating(rated: false, text: "8.4 IMDb") : episode.rating)
                        .placeholderState(loadingExtras)
                }
            }
            if extrasFailed {
                CreditsUnavailable()
            } else {
                EpisodeFaces(credits: loadingExtras ? Episode.placeholder.credits : episode.credits)
                    .placeholderState(loadingExtras)
            }
        }
    }
}
