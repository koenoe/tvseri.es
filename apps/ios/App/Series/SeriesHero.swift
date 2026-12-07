import Artwork
import Core
import SwiftUI

/// The art owns the first screen and the hero block hangs from its foot:
/// 32 pt above it closed and open wide, 24 pt above the tab bar held tall
/// (Show boards, "One rule on every pose"). Open wide the block keeps the
/// left page's width, clear of the fold.
struct SeriesHero: View {
    let series: Series
    let firstScreen: CGFloat
    @Binding var synopsisColumn: SynopsisColumn?
    let onReadMore: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Keeps the title off the status bar at the largest text sizes.
            Spacer(minLength: Spacing.s64 + Spacing.s8)
            HeroBlock(series: series, synopsisColumn: $synopsisColumn, onReadMore: onReadMore)
        }
        .padding(.horizontal, Spacing.page)
        .padding(.bottom, pose == .tall ? Spacing.s24 : Spacing.s32)
        .frame(maxWidth: .infinity, minHeight: firstScreen, alignment: .bottomLeading)
        .background(alignment: .top) {
            HeroArt(backdrop: series.art.backdrop, color: series.art.backdropColor, height: artHeight)
                // Edge to edge under the vertical bar's glass. Not
                // backgroundExtensionEffect (TOKENS.md §2): it clips to the
                // band, cutting the web shade's glow off in a hard line.
                .ignoresSafeArea(.container, edges: .horizontal)
        }
    }

    /// Closed the web's 520 pt phone band; held tall 720, so it reaches the
    /// hero; open wide the whole first screen.
    private var artHeight: CGFloat {
        switch pose {
        case .closed: 520
        case .tall: 720
        case .wide: max(firstScreen, 520)
        }
    }
}

/// The hero's words, in the web's order, 12 apart (the boards' hero block):
/// title art, the meta line, the description, the IMDb rating beside the
/// circles. Signed out there's no progress line or Your circle line: those
/// come with the member's slice. Open wide the block keeps the left page,
/// except the description, which takes the web's width rule
/// (`HERO_DESCRIPTION`: 973 of the 1216 page, four fifths of the page's
/// content width); closed and held tall everything spans the column.
private struct HeroBlock: View {
    let series: Series
    @Binding var synopsisColumn: SynopsisColumn?
    let onReadMore: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.kitWide) private var kitWide
    @Environment(AppModel.self) private var model
    @State private var contentWidth: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Group {
                TitleTreatment(series: series)
                // The facts left, the age rating and the service right
                // (the board's meta row, `justify-between`).
                HStack(spacing: Spacing.s16) {
                    HeroFacts(series: series)
                    Spacer(minLength: 0)
                    RatingAndProvider(rating: series.contentRating, provider: series.provider)
                }
                if model.phase != .signedIn, let progress = series.progress, !progress.facts.isEmpty {
                    ProgressLine(progress: progress)
                }
                if let prompt = series.prompt {
                    SeenBeforePrompt(seriesID: series.id, title: series.title, prompt: prompt)
                }
            }
            .frame(maxWidth: blockWidth, alignment: .leading)
            if !series.description.isEmpty {
                HeroDescription(text: series.description, onReadMore: onReadMore)
                    .frame(maxWidth: descriptionWidth, alignment: .leading)
            }
            ratingAndCircles
                .frame(maxWidth: blockWidth, alignment: .leading)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { contentWidth = $0 }
        .background(alignment: .topLeading) {
            // The synopsis sheet's text, measured in this column before
            // Read more is tapped.
            if !series.description.isEmpty {
                SynopsisProbe(text: series.description, measured: $synopsisColumn)
            }
        }
    }

    /// The web's `HERO_ACTIONS_ROW`: closed and held tall the rating left
    /// and the circles right; open wide (the web's md) the circles 48 after
    /// the rating. Without a rating (none, or its read failed) the circles
    /// start at the left edge (`HERO_RATING_CELL`).
    private var ratingAndCircles: some View {
        HStack(spacing: kitWide ? Spacing.s48 : Spacing.s16) {
            if let rating = series.imdb?.rating {
                IMDbRating(rating: rating)
                if !kitWide { Spacer(minLength: 0) }
            }
            HeroCircles()
        }
    }

    private var blockWidth: CGFloat {
        leadingPane ?? .infinity
    }

    private var descriptionWidth: CGFloat {
        pose == .wide && contentWidth > 0 ? contentWidth * 0.8 : .infinity
    }
}

/// The meta line on one line, as the board: year and seasons whole, the
/// genres giving way with an ellipsis. Each fact's icon comes from its kind
/// (the web's `HeroMeta`: calendar, seasons, tag; none for a kind this build
/// doesn't know); an answer from before the kinds shipped falls back to the
/// web's order.
private struct HeroFacts: View {
    let series: Series

    var body: some View {
        HStack(spacing: Spacing.metaGap) {
            ForEach(Array(items.prefix(3).enumerated()), id: \.offset) { _, item in
                MetaItem(text: item.text, glyph: item.glyph)
                    .layoutPriority(item.shrinks ? 0 : 1)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var items: [(text: String, glyph: Glyph?, shrinks: Bool)] {
        if let meta = series.meta {
            return meta.map { ($0.text, Self.glyph($0.kind), $0.kind == .genres) }
        }
        let kinds: [Series.MetaFact.Kind] = [.date, .seasons, .genres]
        return series.facts.enumerated().map { index, text in
            let kind = index < kinds.count ? kinds[index] : .unknown
            return (text, Self.glyph(kind), kind == .genres)
        }
    }

    private static func glyph(_ kind: Series.MetaFact.Kind) -> Glyph? {
        switch kind {
        case .date: .calendar13
        case .seasons: .season13
        case .genres: .tag13
        case .unknown: nil
        }
    }
}

/// The age rating and the streaming service after the meta line (the web's
/// `RatingAndProvider`; Guide · Components, Code chips): the rating in its
/// outlined 24 pt box (r6, 1 pt white/20, `caption` white/60, tabular), the
/// service's logo tile 24 pt (r6), 8 apart. Either is left out without
/// one; not links.
private struct RatingAndProvider: View {
    let rating: Series.ContentRating?
    let provider: Series.Provider?

    var body: some View {
        HStack(spacing: Spacing.s8) {
            if let rating {
                Text(rating.value)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                    .padding(.horizontal, Spacing.s4)
                    .frame(minWidth: 24, minHeight: 24)
                    .overlay { RoundedRectangle(cornerRadius: 6).strokeBorder(.white.opacity(0.2), lineWidth: 1) }
                    .accessibilityLabel(rating.label)
            }
            if let provider {
                LogoMark(url: provider.logo, slot: .icon) {
                    Color.white.opacity(0.1)
                }
                .frame(width: 24, height: 24)
                .clipShape(.rect(cornerRadius: 6))
                .accessibilityElement()
                .accessibilityLabel(provider.label)
            }
        }
        .fixedSize()
    }
}
