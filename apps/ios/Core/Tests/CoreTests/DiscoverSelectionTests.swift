import Core
import Foundation
import Testing

/// Which lens, tab and page Discover shows: the viewer's choice while it's
/// still offered, else the first; a link only where the app has its page.
struct DiscoverSelectionTests {
    @Test func theFirstLensShowsUntilOneIsChosen() throws {
        let discover = try DiscoverContractTests.hub()

        #expect(discover.lens(chosen: nil)?.id == .duration)
        #expect(discover.lens(chosen: .network)?.id == .network)
    }

    @Test func aChosenLensTheAnswerNoLongerOffersFallsBackToTheFirst() throws {
        var discover = try DiscoverContractTests.hub()
        discover.lenses.removeAll { $0.id == .theme }

        #expect(discover.lens(chosen: .theme)?.id == .duration)
    }

    @Test func aTargetOpensALandingOrAnIndexOnlyWhereTheAppHasThem() {
        #expect(LandingTarget(kind: .genre, slug: "crime").opens)
        #expect(LandingTarget(kind: .decade, slug: nil).opens)
        #expect(LandingTarget(kind: .country, slug: nil).opens)
        // No index of themes, genres or lengths on the web either.
        #expect(!LandingTarget(kind: .theme, slug: nil).opens)
        #expect(!LandingTarget(kind: .genre, slug: "").opens)
        #expect(!LandingTarget(kind: .unknown, slug: "anime").opens)
    }

    @Test func aTileWithoutItsArtDrawsCalm() throws {
        let json = #"{"focus":{"x":0.5,"y":0.5},"image":"","line":"","lineIcon":"season","look":"backdrop","name":"Japan","posters":[],"target":{"kind":"country","slug":"jp"},"wordmark":null}"#
        var tile = try JSONDecoder().decode(Discover.Tile.self, from: Data(json.utf8))
        #expect(tile.drawnLook == .calm)

        tile.look = .deck
        tile.posters = ["a", "b", "c"]
        #expect(tile.drawnLook == .deck)

        tile.focus = .init(x: 1.4, y: -0.2)
        #expect(tile.focus.clamped == .init(x: 1, y: 0))
    }

    @Test func aSwitchShowsTheChosenTabWhileItIsOffered() throws {
        let landing = try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/genre.json"))
        let section = try #require(landing.sections.first { $0.kind == .switch })
        let second = try #require(section.tabs.dropFirst().first)

        #expect(section.tab(chosen: nil)?.key == section.tabs.first?.key)
        #expect(section.tab(chosen: second.key)?.key == second.key)
        #expect(section.tab(chosen: "gone")?.key == section.tabs.first?.key)
    }

    @Test func eachLandingAndIndexIsKeptUnderItsOwnKey() {
        let crime = Screen<Landing>.landing(.genre, slug: "crime")
        let drama = Screen<Landing>.landing(.genre, slug: "drama")

        #expect(crime.path == "/api/app/discover/genre/crime")
        #expect(crime.key != drama.key)
        #expect(crime.access == .public)
        #expect(Screen<LandingIndex>.landingIndex(.country).path == "/api/app/discover/country")
        #expect(Screen<Discover>.discover.path == "/api/app/discover")
    }
}
