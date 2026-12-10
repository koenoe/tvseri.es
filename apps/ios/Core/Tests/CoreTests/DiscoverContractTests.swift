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

    @Test func theHubReadsTheBoardsSixLensesThenItsSectionsInTheWebsOrder() throws {
        let discover = try Self.hub()

        #expect(discover.title == "Discover")
        #expect(!discover.subtitle.isEmpty)
        #expect(discover.lenses.map(\.id) == [.duration, .decade, .country, .language, .network, .theme])
        #expect(discover.lenses.allSatisfy { !$0.title.isEmpty && ($0.failed || !$0.tiles.isEmpty) })
        let kinds = discover.sections.map(\.kind)
        #expect(kinds.first == .essentials)
        #expect(kinds.contains(.genre))
        #expect(kinds == kinds.sorted { Self.order($0) < Self.order($1) })
    }

    @Test func everyTileAndCardOpensAPageOfTheApp() throws {
        let discover = try Self.hub()
        let tiles = discover.lenses.flatMap(\.tiles) + discover.sections.flatMap(\.tiles)

        #expect(!tiles.isEmpty)
        let allOpen = tiles.allSatisfy { $0.target.opens }
        #expect(allOpen)
        #expect(discover.sections.flatMap(\.cards).allSatisfy { $0.target?.opens == true })
        // Decade's Before 1990 opens the decades' index.
        let decade = try #require(discover.lenses.first { $0.id == .decade })
        #expect(decade.tiles.contains { $0.target == LandingTarget(kind: .decade, slug: nil) })
    }

    @Test func aLensSectionOrTileOfANewKindIsLeftOut() throws {
        let file = try #require(try Contract.files("app-future", "discover").first)
        let discover = try JSONDecoder().decode(Discover.self, from: Data(contentsOf: file))

        #expect(!discover.lenses.contains { $0.id == .unknown })
        #expect(!discover.sections.contains { $0.kind == .unknown })
        let lensTilesOpen = discover.lenses.flatMap(\.tiles).allSatisfy { $0.target.opens }
        #expect(lensTilesOpen)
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
        #expect(!landing.end.title.isEmpty && !landing.end.line.isEmpty)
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
        let file = try #require(try Contract.files("app", "discover").first)
        return try JSONDecoder().decode(Discover.self, from: Data(contentsOf: file))
    }

    /// The web's order of the sections under the lenses.
    private static func order(_ kind: Discover.Section.Kind) -> Int {
        [Discover.Section.Kind.essentials, .favourites, .goDeeper, .genre].firstIndex(of: kind) ?? 99
    }
}
