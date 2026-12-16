import Core
import SwiftUI

/// The card's first page: the series' logo, its facts
/// (`WelcomeCardFacts`) and the question with its answers
/// (`WelcomeCardAnswers`); ghosts until the series lands.
struct WelcomeCardSeriesPage<Answers: View>: View {
    let series: Series?
    let provider: Series.Provider?
    let isOut: Bool
    @ViewBuilder let answers: Answers

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    private var compact: Bool {
        horizontalSizeClass != .regular
    }

    var body: some View {
        let titleBox = WelcomeCardLayout.titleBox(compact: compact)
        VStack(alignment: .leading, spacing: 0) {
            if let series {
                TitleArt(
                    logo: series.art.logo,
                    title: series.title,
                    variant: .hero,
                    box: titleBox,
                    lines: compact ? 1 : 2
                )
                .accessibilityAddTraits(.isHeader)
                .recordsSnapshotFrame("welcome-card-logo")
            } else {
                Ghost(shape: RoundedRectangle(cornerRadius: 8))
                    .frame(width: compact ? 200 : 260, height: titleBox.height)
                    .ghostPulse()
                    .accessibilityHidden(true)
            }

            WelcomeCardFacts(series: series, provider: provider, isOut: isOut, compact: compact)

            answers
                .recordsSnapshotFrame("welcome-card-answers")
                .padding(.top, WelcomeCardLayout.blockTop)
        }
    }
}

/// The series page's spacing and boxes, shared by its views and its
/// ghost height.
enum WelcomeCardLayout {
    /// Between the page's blocks (facts, synopsis, rating, answers).
    static let blockTop = Spacing.s20

    static func titleBox(compact: Bool) -> CGSize {
        compact ? CGSize(width: 240, height: 60) : CGSize(width: 300, height: 74)
    }

    static func metaTop(compact: Bool) -> CGFloat {
        compact ? Spacing.s16 : Spacing.s24
    }

    /// The page's height as its ghosts lay it out (the series still to
    /// come), its answers one row: the logo's box, the facts' meta line,
    /// three synopsis lines and, for a series that's out, the rating, then
    /// the question and a row of `md` capsules, each line rounded to the
    /// pixel as `Text` lays it out. For the held-tall sheet's first detent
    /// (`fittedSheetDetents`), before the card has measured itself.
    static func ghostHeight(compact: Bool, isOut: Bool, wide: Bool, typeSize: DynamicTypeSize, displayScale: CGFloat) -> CGFloat {
        func line(_ token: KitFont, _ weight: Font.Weight? = nil) -> CGFloat {
            token.laidOutLineBox(wide: wide, weight: weight, typeSize: typeSize, displayScale: displayScale)
        }
        let meta = metaTop(compact: compact) + max(30, line(.meta))
        let synopsis = blockTop + 3 * line(.synopsis)
        let rating: CGFloat = isOut ? blockTop + IMDbRating.ratedHeight(wide: wide, typeSize: typeSize, displayScale: displayScale) : 0
        let answers = blockTop + line(.bodySm, .semibold) + Spacing.s12 + CapsuleSize.md.scaledHeight(at: typeSize)
        return titleBox(compact: compact).height + meta + synopsis + rating + answers
    }
}
