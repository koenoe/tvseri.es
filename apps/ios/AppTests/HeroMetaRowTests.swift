import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

@MainActor
struct HeroMetaRowTests {
    @Test func variantsShortenGenresWholeBeforeDroppingFacts() {
        let facts = [
            HeroFact(kind: .date, icon: .calendar, text: "2026–"),
            HeroFact(kind: .seasons, icon: .season, text: "1 season"),
            HeroFact(kind: .genres, icon: .tag, text: "Crime, Drama, Mystery"),
        ]

        let variants = HeroMetaRow.variants(for: facts).map { $0.map(\.text) }

        #expect(variants == [
            ["2026–", "1 season", "Crime, Drama, Mystery"],
            ["2026–", "1 season", "Crime, Drama"],
            ["2026–", "1 season", "Crime"],
            ["2026–", "1 season"],
            ["2026–"],
        ])
    }

    @Test func variantsDropSingleGenreWholeInsteadOfCutting() {
        let facts = [
            HeroFact(kind: .date, icon: .calendar, text: "2025–"),
            HeroFact(kind: .seasons, icon: .season, text: "2 seasons"),
            HeroFact(kind: .genres, icon: .tag, text: "Action & Adventure"),
        ]

        let variants = HeroMetaRow.variants(for: facts).map { $0.map(\.text) }

        #expect(variants == [
            ["2025–", "2 seasons", "Action & Adventure"],
            ["2025–", "2 seasons"],
            ["2025–"],
        ])
    }

    @Test func tightClosedRowKeepsSingleLineHeightWithoutOverflow() {
        let facts = [
            HeroFact(kind: .date, icon: .calendar, text: "1997–"),
            HeroFact(kind: .seasons, icon: .season, text: "29 seasons"),
            HeroFact(kind: .genres, icon: .tag, text: "Comedy, Animation"),
        ]
        let rating = Series.ContentRating(label: "Rated TV-MA", value: "TV-MA")
        let provider = Series.Provider(label: "fuboTV", logo: "", name: "fuboTV")
        let view = HeroMetaRow(facts: facts, rating: rating, provider: provider)
            .environment(\.kitWide, false)

        for width in [CGFloat(318), 336, 423] {
            let host = UIHostingController(rootView: view)
            let size = host.sizeThatFits(in: CGSize(width: width, height: 200))
            #expect(size.width <= width + 0.5, "row overflowed \(width): \(size.width)")
            #expect(size.height <= 32, "row wrapped at \(width): \(size.height)")
        }
    }
}
