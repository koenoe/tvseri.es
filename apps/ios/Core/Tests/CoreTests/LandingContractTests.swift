import Core
import Foundation
import Testing

/// Each landing carries what its web page draws: the decoration on its
/// ground, the words per width, the kind's own sections, and how a pressed
/// tab redraws the rows below it.
struct LandingContractTests {
    /// A theme whose Spotlight read failed says so (`spotlightFailed`):
    /// the failed card in the tile's place, never a title-led hero.
    @Test func aFailedSpotlightSaysSo() throws {
        let failed = try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/theme-spotlight-failed.json"))
        #expect(failed.hero.spotlight == nil && failed.hero.spotlightFailed)
        #expect(try !Self.landing(.theme).hero.spotlightFailed)
    }

    @Test func aGenreGlowsAndNothingElseDecoratesIt() throws {
        let genre = try Self.landing(.genre)
        let glow = try #require(genre.glow)

        #expect(glow.colour.hasPrefix("#"))
        #expect(glow.strength > 0 && glow.strength < 1)
        #expect(genre.wash == nil && genre.dotMap == nil)
    }

    @Test func aNetworkWashesItsTopAndDrawsItsLogoForItsName() throws {
        let network = try Self.landing(.network)
        let wash = try #require(network.wash)
        let logo = try #require(network.hero.logo)

        #expect(wash.wide.width > wash.phone.width)
        #expect(!logo.src.isEmpty && logo.ratio > 0)
        #expect(network.hero.spotlight?.seasons.isEmpty == false)
    }

    @Test func aMetaItemAPhoneLeavesOutHasNoPhoneWords() throws {
        let network = try Self.landing(.network)
        let since = try #require(network.hero.meta.last)

        #expect(since.text.phone.isEmpty)
        #expect(since.text.wide == "Since 1972")
        #expect(network.hero.line.wide.count > network.hero.line.phone.count)
    }

    @Test func aCountrysDotMapFillsBothWindows() throws {
        let map = try #require(try Self.landing(.country).dotMap)

        for window in [map.phone, map.wide] {
            #expect(window.cells.count == window.cols * window.rows)
            #expect(window.cells.contains(.own))
            #expect(window.cells.contains(.rest))
        }
        #expect(map.wide.cols * Int(map.wide.pitch) == 1440)
    }

    @Test func runsThatDontFillTheWindowAreRefused() {
        // sea × 3, then own × 1: four cells, not the window's six.
        let short = Data([0, 3, 2, 1]).base64EncodedString()
        let json = #"{"cols":3,"rows":2,"pitch":8,"cells":"\#(short)"}"#

        #expect(throws: DecodingError.self) {
            try JSONDecoder().decode(Landing.DotMap.Window.self, from: Data(json.utf8))
        }
    }

    @Test func aRunsLengthIsALittleEndianVarint() throws {
        // rest × 130 (0x82 0x01), then own × 2.
        let cells = Data([1, 0x82, 0x01, 2, 2]).base64EncodedString()
        let json = #"{"cols":66,"rows":2,"pitch":8,"cells":"\#(cells)"}"#
        let window = try JSONDecoder().decode(Landing.DotMap.Window.self, from: Data(json.utf8))

        #expect(window.cells.prefix(130).allSatisfy { $0 == .rest })
        #expect(window.cells.suffix(2) == [.own, .own])
    }

    @Test func aDecadeLeadsWithItsLandscape() throws {
        let decade = try Self.landing(.decade)
        let landscape = try #require(decade.sections.first)

        #expect(landscape.kind == .landscape)
        #expect(landscape.landscape.count == 11)
        #expect(landscape.landscape.first?.bar == 100)
        #expect(landscape.landscape.allSatisfy { $0.cell.left + $0.cell.width <= 100.01 && $0.cell.top + $0.cell.height <= 100.01 })
    }

    @Test func aLanguageSwitchesItsWallsScript() throws {
        let language = try Self.landing(.language)
        let scripts = try #require(language.hero.scripts)
        let wall = try #require(language.sections.last)
        let card = try #require(wall.cards.first)

        #expect(scripts.tabs.map(\.key) == [.native, .romanized, .english])
        #expect(wall.kind == .wall && wall.cards.count == 8)
        #expect(card.lines(.native).lang == "ja")
        #expect(card.lines(.romanized).lang == "ja-Latn")
        #expect(card.lines(.english).title != card.lines(.native).title)
    }

    @Test func aLengthsGridWritesRuntimesAndItsCrumbOpensTheHubSection() throws {
        let duration = try Self.landing(.duration)
        let grid = try #require(duration.sections.first)

        #expect(grid.kind == .grid)
        #expect(grid.shows.allSatisfy { !$0.runtime.isEmpty })
        #expect(duration.hero.crumbHub == "duration")
        #expect(duration.hero.crumbTarget == nil)
    }

    @Test func aLengthsGridReadsOn() throws {
        let more = try JSONDecoder().decode(LandingMore.self, from: Contract.data("app/discover-landing-more/page.json"))
        let screen = Screen<LandingMore>.landingMore(.duration, slug: "one-weekend", cursor: "2")

        #expect(!more.shows.isEmpty)
        #expect(more.nextCursor == "3")
        #expect(screen.path == "/api/app/discover/duration/one-weekend/more")
        #expect(screen.queryItems == [URLQueryItem(name: "cursor", value: "2")])
        #expect(screen.key != Screen<LandingMore>.landingMore(.duration, slug: "one-weekend", cursor: "3").key)
    }

    @Test func aRowBelowASwitchNeverRepeatsThePressedTab() throws {
        let network = try Self.landing(.network)
        let best = try #require(network.sections.first { $0.kind == .switch })
        let running = try #require(network.sections.first { $0.id == "network-running" })
        let plan = try #require(running.neverRepeat)

        for tab in best.tabs {
            let shows = plan.shows(pressed: [best.id: tab.key], firstTabs: network.firstTabs)
            let shownAbove = Set(tab.shows.map(\.id))
            #expect(shows.allSatisfy { !shownAbove.contains($0.id) }, "\(tab.key)")
            #expect(shows.isEmpty || shows.count >= 3)
            #expect(shows.count <= plan.limit)
        }
    }

    @Test func anIndexHasItsGround() throws {
        let index = try JSONDecoder().decode(LandingIndex.self, from: Contract.data("app/discover-index/country.json"))

        #expect(index.ground == "#121718")
    }

    static func landing(_ kind: LandingKind) throws -> Landing {
        try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/\(kind.rawValue).json"))
    }
}
