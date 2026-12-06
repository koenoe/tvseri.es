import Core
import SwiftUI

/// The art owns the first screen and the hero block hangs from its foot:
/// 32 pt above it closed and open wide, 24 pt above the tab bar held tall
/// (Show boards, "One rule on every pose"). Open wide the block keeps the
/// left page's width, clear of the fold.
struct SeriesHero: View {
    let series: Series
    let ink: Color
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
            HeroArt(backdrop: series.art.backdrop, ink: ink, height: artHeight)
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
        VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                TitleTreatment(series: series)
                HeroFacts(facts: series.facts)
            }
            if !series.description.isEmpty {
                HeroDescription(text: series.description, onReadMore: onReadMore)
            }
            HStack(spacing: Spacing.s24) {
                if let rating = series.imdb?.rating {
                    IMDbRating(rating: rating)
                }
                HeroCircles()
            }
        }
    }
}

/// The meta line: year, seasons, genres, each with its small line symbol.
private struct HeroFacts: View {
    let facts: [String]

    var body: some View {
        FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                MetaItem(text: fact, symbol: Self.symbol(index))
            }
        }
        .accessibilityElement(children: .combine)
    }

    /// The web draws the year, the seasons and the genres in this order.
    private static func symbol(_ index: Int) -> String? {
        switch index {
        case 0: "calendar"
        case 1: "square.stack"
        case 2: "tag"
        default: nil
        }
    }
}
