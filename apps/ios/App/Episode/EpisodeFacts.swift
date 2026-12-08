import Artwork
import Core
import SwiftUI

/// The episode's words (`EpisodeFacts.tsx`, the board's left column): the
/// series' logo in its 122 × 20 box (every pose: the bar names only the
/// episode), "Season 4 · Episode 1 of 10", the title, date · length ·
/// rating, the guest stars' faces and, open wide, the record row 40 below
/// them. Groups sit 16 apart, lines within a group 8.
struct EpisodeFacts: View {
    let series: Series
    let episode: Episode
    /// Open wide the record row ends the column; closed it floats at the
    /// sheet's foot instead.
    let record: Bool
    var startWithDatePicker = false
    @Binding var showingDatePanel: Bool
    var loadingExtras = false
    var busy = false
    var onToggleWatch: (() -> Void)? = nil
    var onSetDate: ((MarkWhen) -> Void)? = nil
    var onToggleSkip: (() -> Void)? = nil
    var onSeeHistory: (() -> Void)? = nil

    var body: some View {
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
                    .kitFont(.title1)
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
                        .modifier(ConditionalPlaceholder(active: loadingExtras))
                }
            }
            EpisodeFaces(credits: loadingExtras ? Episode.placeholder.credits : episode.credits)
                .modifier(ConditionalPlaceholder(active: loadingExtras))
            if record {
                EpisodeRecordRow(
                    episode: episode,
                    fill: .white.opacity(0.08),
                    groundColor: Color(ink: series.art.backdropColor).mix(with: .white, by: 0.03, in: .device),
                    startWithDatePicker: startWithDatePicker,
                    showingDatePanel: $showingDatePanel,
                    onToggleWatch: onToggleWatch,
                    onSetDate: onSetDate,
                    onToggleSkip: onToggleSkip,
                    onSeeHistory: onSeeHistory,
                    busy: busy
                )
                // With the column's 16: the web's room for a face's caption.
                .padding(.top, Spacing.s24)
            }
        }
    }
}
