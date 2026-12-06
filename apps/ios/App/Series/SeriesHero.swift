import Core
import SwiftUI

/// The art owns the first screen and the hero block hangs from its foot:
/// 32 pt above it closed and open wide, 24 pt above the tab bar held tall
/// (Show boards, "One rule on every pose"). Open wide the block keeps the
/// left page's width, clear of the fold.
struct SeriesHero: View {
    let series: Series
    let firstScreen: CGFloat
    let onReadMore: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.foldX) private var foldX

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Keeps the title off the status bar at the largest text sizes.
            Spacer(minLength: 72)
            HeroBlock(series: series, onReadMore: onReadMore)
                .frame(maxWidth: blockWidth, alignment: .leading)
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

    private var blockWidth: CGFloat {
        pose == .wide ? max(0, foldX - Spacing.foldGap / 2 - Spacing.page) : .infinity
    }
}

/// The hero's words, in the web's order: title art, the meta line, the
/// description, the IMDb rating beside the circles. Signed out there's no
/// progress line or Your circle line: those come with the member's slice.
private struct HeroBlock: View {
    let series: Series
    let onReadMore: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            TitleTreatment(series: series)
            HeroFacts(facts: series.facts)
            if !series.description.isEmpty {
                HeroDescription(text: series.description, onReadMore: onReadMore)
            }
            // The rating left, the circles right, across the column.
            HStack(spacing: Spacing.s16) {
                if let rating = series.imdb?.rating {
                    IMDbRating(rating: rating)
                }
                Spacer(minLength: 0)
                HeroCircles()
            }
        }
    }
}

/// The meta line on one line, as the board: year and seasons whole, the
/// genres giving way with an ellipsis.
private struct HeroFacts: View {
    let facts: [String]

    var body: some View {
        HStack(spacing: Spacing.s16) {
            ForEach(Array(facts.prefix(3).enumerated()), id: \.offset) { index, fact in
                MetaItem(text: fact, glyph: Self.glyph(index))
                    .layoutPriority(index == 2 ? 0 : 1)
            }
        }
        .accessibilityElement(children: .combine)
    }

    /// The web draws the year, the seasons and the genres in this order.
    private static func glyph(_ index: Int) -> Glyph? {
        switch index {
        case 0: .calendar13
        case 1: .season13
        case 2: .tag13
        default: nil
        }
    }
}
