import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The series card's facts take their ghosts' height when the series lands
/// with a three-line synopsis (16 Dec: the ghost's meta row, synopsis gaps
/// and rating were 6, 12 and 18 pt off, and the card shrank 10 pt under the
/// held-tall sheet). A shorter synopsis still changes the height; the
/// sheet springs to it (`theSeriesLandingLateInTheRiseNeverSteps`).
@MainActor
struct WelcomeCardGhostTests {
    @Test(arguments: [true, false])
    func theFactsGhostIsTheLoadedFactsHeight(compact: Bool) throws {
        let series = try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8))
        let width = try #require(Self.threeLineWidth(series), "no width lays the synopsis out in three lines")
        for provider in [series.provider, nil] {
            let ghost = Self.height(WelcomeCardFacts(series: nil, provider: provider, isOut: true, compact: compact), width: width)
            let loaded = Self.height(WelcomeCardFacts(series: series, provider: provider, isOut: true, compact: compact), width: width)
            #expect(abs(ghost - loaded) < 1, "compact \(compact), provider \(provider != nil), \(width) wide: the ghost \(ghost), loaded \(loaded)")
        }
    }

    /// The rating block the estimate counts is the one `IMDbRating` draws.
    @Test(arguments: [false, true])
    func theEstimatesRatingIsTheBadgesHeight(wide: Bool) {
        let rating = Series.IMDb(rating: Series.IMDb.Rating(value: "7.9", votes: "121.6K"), url: nil)
        let drawn = Self.height(IMDbRating(imdb: rating).environment(\.kitWide, wide), width: 400)
        let counted = IMDbRating.ratedHeight(wide: wide, typeSize: .large, displayScale: 3)
        #expect(abs(drawn - counted) < 1, "wide \(wide): drawn \(drawn), counted \(counted)")
    }

    /// A width at which the series' synopsis takes exactly three lines.
    private static func threeLineWidth(_ series: Series) -> CGFloat? {
        let line = KitFont.synopsis.laidOutLineBox(wide: false, typeSize: .large, displayScale: 3)
        let text = Text(verbatim: Welcome.excerpt(series.description))
            .kitFont(.synopsis)
            .fixedSize(horizontal: false, vertical: true)
        return stride(from: 520.0, through: 200, by: -10).first { width in
            abs(height(text, width: width) - 3 * line) < 1
        }
    }

    /// Stacked as the card stacks them: no spacing between the facts' blocks.
    private static func height(_ view: some View, width: CGFloat) -> CGFloat {
        let sized = VStack(alignment: .leading, spacing: 0) { view }
            .frame(width: width)
            .fixedSize(horizontal: false, vertical: true)
            .environment(DemoServices.model(.signedIn))
        return UIHostingController(rootView: sized).sizeThatFits(in: CGSize(width: width, height: 4000)).height
    }
}
