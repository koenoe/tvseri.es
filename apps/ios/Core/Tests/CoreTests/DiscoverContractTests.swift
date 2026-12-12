import Core
import Foundation
import Testing

/// Discover's answers decode from the server's own fixtures, in the web's
/// order, and whatever a later server adds that this build can't draw or
/// open is left out rather than failing the page.
struct DiscoverContractTests {
    @Test(arguments: ["app", "app-future"])
    func everyHubAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "discover")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(generation)/discover/\(file.lastPathComponent)") {
                try JSONDecoder().decode(Discover.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test(arguments: ["app", "app-future"])
    func everyLandingAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "discover-landing")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(generation)/discover-landing/\(file.lastPathComponent)") {
                try JSONDecoder().decode(Landing.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test(arguments: ["app", "app-future"])
    func everyIndexAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "discover-index")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(generation)/discover-index/\(file.lastPathComponent)") {
                try JSONDecoder().decode(LandingIndex.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test func theHubReadsTheWebsSectionsInTheWebsOrder() throws {
        let discover = try Self.hub()

        #expect(discover.title == "Discover")
        #expect(!discover.subtitle.isEmpty)
        #expect(discover.region == "Streaming in the United Kingdom")
        #expect(discover.updated.hasPrefix("Updated "))
        #expect(discover.sections.map(\.kind) == [.duration, .favourites, .goDeeper, .decade, .where, .network, .theme, .genre])
        #expect(discover.sections.allSatisfy { !$0.title.isEmpty && !$0.failed })
        let duration = try #require(discover.sections.first)
        #expect(duration.description.phone == "Shortest first; a wider tile is a longer watch.")
        #expect(duration.description.wide.hasPrefix("Four lengths on one ruler"))
        #expect(discover.sections[1].descriptionIcon == .rule)
    }

    @Test func durationLaysItsLengthsOnTheRulerAndTheEndedSeriesApart() throws {
        let discover = try Self.hub()
        guard case let .duration(cells) = try #require(discover.sections.first).body else {
            Issue.record("the first section is not Duration")
            return
        }
        #expect(cells.map(\.range) == ["Under 6 h", "6–10 h", "One season", "5+ seasons", "Ended, any length"])
        #expect(cells.map(\.width) == [140, 160, 184, 224, 156])
        #expect(cells.map(\.apart) == [false, false, false, false, true])
    }

    @Test func decadeReadsOldestFirstBefore1990OpeningTheIndex() throws {
        let discover = try Self.hub()
        guard case let .decade(decade) = try #require(discover.sections.first { $0.kind == .decade }).body else {
            Issue.record("no Decade")
            return
        }
        #expect(decade.axis == ["Before 2000", "2000 to 2019", "2020 to now"])
        #expect(decade.now == "now")
        #expect(decade.cells.map(\.era) == ["1989 and older", "1990", "2000", "2010", "2020"])
        #expect(decade.cells.first?.tile.target == LandingTarget(kind: .decade, slug: nil))
        #expect(decade.cells.map(\.big) == [false, false, false, false, true])
    }

    @Test func networkOpensOnTodaysEssentialsThenItsTiles() throws {
        let discover = try Self.hub()
        guard case let .network(network) = try #require(discover.sections.first { $0.kind == .network }).body else {
            Issue.record("no Network")
            return
        }
        #expect(network.all.target == LandingTarget(kind: .network, slug: nil))
        let essentials = try #require(network.essentials)
        #expect(essentials.all.hasSuffix("\(essentials.name) series"))
        #expect(essentials.shows.count >= 3)
        #expect(!network.essentialsFailed)
        #expect(network.more?.target == LandingTarget(kind: .network, slug: nil))
        #expect(network.tiles.count == 4)
    }

    @Test func genreReadsBothPackingsEveryGenreOnce() throws {
        let discover = try Self.hub()
        guard case let .genre(genre) = try #require(discover.sections.last).body else {
            Issue.record("Genre is not last")
            return
        }
        let slugs = Set(genre.tiles.compactMap(\.target.slug))
        for wide in [false, true] {
            let rows = genre.packed(wide: wide)
            #expect(Set(rows.flatMap { $0.map(\.tile.target.slug) }) == slugs)
        }
        #expect(genre.packed(wide: false).count == 7)
        #expect(genre.packed(wide: true).count == 3)
    }

    @Test func everyTileAndCardOpensAPageOfTheApp() throws {
        let discover = try Self.hub()
        let tiles = discover.sections.flatMap(\.tiles)

        #expect(tiles.count > 30)
        #expect(tiles.allSatisfy { $0.target.opens })
        let cards = discover.sections.flatMap { section -> [Discover.Card] in
            if case let .goDeeper(cards) = section.body { return cards }
            return []
        }
        #expect(!cards.isEmpty)
        #expect(cards.allSatisfy { $0.target?.opens == true })
    }

    @Test func aFailedSectionKeepsItsPlaceAndEssentialsFailsAlone() throws {
        let discover = try JSONDecoder().decode(Discover.self, from: Contract.data("app/discover/failed.json"))

        #expect(discover.sections.map(\.kind) == [.duration, .favourites, .goDeeper, .decade, .where, .network, .theme, .genre])
        #expect(discover.sections.filter(\.failed).map(\.kind) == [.duration, .goDeeper])
        #expect(discover.updated.isEmpty)
        guard case let .network(network) = try #require(discover.sections.first { $0.kind == .network }).body else {
            Issue.record("no Network")
            return
        }
        #expect(network.essentials == nil)
        #expect(network.essentialsFailed)
        #expect(!network.tiles.isEmpty)
    }

    @Test func aSectionOrTileOfANewKindIsLeftOut() throws {
        let file = try #require(try Contract.files("app-future", "discover").first)
        let discover = try JSONDecoder().decode(Discover.self, from: Data(contentsOf: file))

        #expect(discover.sections.map(\.kind) == [.theme, .duration])
        #expect(discover.sections.flatMap(\.tiles).allSatisfy { $0.target.opens })
        #expect(discover.sections.first?.tiles.map(\.name) == ["Dystopia"])
    }

    @Test(arguments: LandingKind.allCases.filter { $0 != .unknown })
    func eachKindsLandingReadsItsHeroSectionsAndEnd(_ kind: LandingKind) throws {
        let landing = try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/\(kind.rawValue).json"))

        #expect(landing.kind == kind)
        #expect(!landing.hero.title.isEmpty)
        #expect(landing.ground.hasPrefix("#") && landing.ground.count == 7)
        #expect(!landing.sections.isEmpty)
        #expect(landing.sections.allSatisfy { $0.kind != .unknown })
        #expect(Set(landing.sections.map(\.id)).count == landing.sections.count)
        #expect(!landing.end.title.phone.isEmpty && !landing.end.title.wide.isEmpty && !landing.end.line.isEmpty)
        let chipsOpen = landing.hero.chips.allSatisfy { $0.target.opens }
        #expect(chipsOpen)
    }

    @Test func aLandingsSectionOfANewKindIsLeftOut() throws {
        let file = try #require(try Contract.files("app-future", "discover-landing").first)
        let landing = try JSONDecoder().decode(Landing.self, from: Data(contentsOf: file))

        #expect(landing.sections.allSatisfy { $0.kind != .unknown })
    }

    @Test func anIndexListsItsLandingsAsChips() throws {
        let file = try #require(try Contract.files("app", "discover-index").first)
        let index = try JSONDecoder().decode(LandingIndex.self, from: Data(contentsOf: file))

        #expect(index.kind.hasIndex)
        #expect(index.failed || !index.chips.isEmpty)
        #expect(index.chips.allSatisfy { $0.target.kind == index.kind && $0.target.slug != nil })
    }

    static func hub() throws -> Discover {
        try JSONDecoder().decode(Discover.self, from: Contract.data("app/discover/signed-out.json"))
    }

}
