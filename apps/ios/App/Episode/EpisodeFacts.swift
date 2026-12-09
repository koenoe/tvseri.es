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

    @Environment(\.windowSize) private var windowSize

    private var titleType: EpisodeTitleType {
        EpisodeTitleType(width: windowSize.width, title: episode.title)
    }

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
                    .kitFont(
                        .title1,
                        weight: titleType.weight,
                        size: titleType.size,
                        lineHeight: titleType.lineHeight,
                        tracking: titleType.tracking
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

/// The episode title's type as the web steps it by the window's width
/// (`EpisodeFacts.tsx`): below 896 (56rem) 24 / 32 semibold; from 896 to
/// 1023 48 bold on a 0.96 line at −0.03em (the Duo open wide); from 1024
/// (lg) the title's length ladder (104, 80 past 16 characters, 64 past 28)
/// bold on a 0.92 line at −0.045em.
struct EpisodeTitleType: Equatable {
    let size: CGFloat
    let lineHeight: CGFloat
    let weight: Font.Weight
    let tracking: CGFloat

    init(width: CGFloat, title: String) {
        if width < 896 {
            size = 24
            lineHeight = 32
            weight = .semibold
            tracking = 0
        } else if width < 1024 {
            size = 48
            lineHeight = 48 * 0.96
            weight = .bold
            tracking = -0.03
        } else {
            size = title.count > 28 ? 64 : title.count > 16 ? 80 : 104
            lineHeight = size * 0.92
            weight = .bold
            tracking = -0.045
        }
    }
}
