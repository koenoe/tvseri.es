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

    @Environment(\.measuringSheet) private var measuringSheet

    private var compact: Bool {
        horizontalSizeClass != .regular
    }

    var body: some View {
        let titleBox = WelcomeCardLayout.titleBox(compact: compact)
        VStack(alignment: .leading, spacing: 0) {
            if let series, measuringSheet, !series.art.logo.isEmpty {
                Color.clear.frame(width: titleBox.width, height: titleBox.height)
            } else if let series {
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

/// The series page's spacing and boxes.
enum WelcomeCardLayout {
    /// Between the page's blocks (facts, synopsis, rating, answers).
    static let blockTop = Spacing.s20

    static func titleBox(compact: Bool) -> CGSize {
        compact ? CGSize(width: 240, height: 60) : CGSize(width: 300, height: 74)
    }

    static func metaTop(compact: Bool) -> CGFloat {
        compact ? Spacing.s16 : Spacing.s24
    }
}
