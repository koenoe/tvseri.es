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

    @Test func shortenedGenresKeepTheLinksOfTheGenresTheyKeep() {
        let crime = LandingLink(text: "Crime", target: LandingTarget(kind: .genre, slug: "crime"))
        let drama = LandingLink(text: "Drama", target: LandingTarget(kind: .genre, slug: "drama"))
        let mystery = LandingLink(text: "Mystery", target: LandingTarget(kind: .genre, slug: "mystery"))
        let facts = [
            HeroFact(kind: .date, icon: .calendar, text: "2026–"),
            HeroFact(kind: .genres, icon: .tag, text: "Crime, Drama, Mystery", links: [crime, drama, mystery]),
        ]

        let genres = HeroMetaRow.variants(for: facts).compactMap { $0.last?.kind == .genres ? $0.last : nil }

        #expect(genres.map(\.text) == ["Crime, Drama, Mystery", "Crime, Drama", "Crime"])
        #expect(genres.map(\.links) == [[crime, drama, mystery], [crime, drama], [crime]])
    }

    @Test func theSeriesGenresBecomeTheGenreFactsLinks() throws {
        let series = try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8))

        let facts = HeroMetaRow.facts(for: series)

        #expect(facts.first { $0.kind == .genres }?.links == series.genres)
        let othersLinkNowhere = facts.filter { $0.kind != .genres }.allSatisfy { $0.links.isEmpty }
        #expect(othersLinkNowhere)
        #expect(HeroMetaRow.links(in: facts))
        #expect(!HeroMetaRow.links(in: facts.filter { $0.kind != .genres }))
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
