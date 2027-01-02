import Foundation
import Testing
@testable import Core

/// Links to the website that iOS hands the app.
struct AppPlaceTests {
    private struct Case: Decodable {
        let expected: Bool
        let link: String
    }

    private func place(_ path: String, host: String = "www.tvseri.es") throws -> AppPlace? {
        AppPlace(link: try #require(URL(string: "https://\(host)\(path)")))
    }

    /// The website's association file decides what iOS hands over: none of
    /// it may end nowhere.
    @Test func everyLinkTheWebsiteGivesTheAppHasItsPage() throws {
        let given = try Contract.cases("app-links/opensTheApp", as: Case.self).filter(\.expected)
        #expect(!given.isEmpty)
        for link in given.map(\.link) {
            #expect(try place(link) != nil, "\(link)")
        }
    }

    @Test(arguments: [
        ("/287238/furious", AppPlace.series(287_238)),
        ("/287238", .series(287_238)),
        ("/136315/the-bear?season=2", .series(136_315, season: 2)),
        ("/136315/the-bear?season=2&episode=6", .series(136_315, season: 2, episode: 6)),
        ("/person/17419/bryan-cranston", .person(17_419)),
        ("/u/juno", .member("juno")),
        ("/u/Juno/", .member("juno")),
        ("/u/juno/calendar", .member("juno", .calendar)),
        ("/u/juno/library", .member("juno", .shelf(.watching))),
        ("/u/juno/library/up-to-date", .member("juno", .shelf(.upToDate))),
        ("/u/juno/stats/2025", .member("juno", .year(2025))),
    ])
    func aLinkOpensItsOwnPage(_ path: String, _ expected: AppPlace) throws {
        #expect(try place(path) == expected)
        #expect(try place(path, host: "tvseri.es") == expected)
    }

    @Test(arguments: [
        "", "/", "/discover", "/0", "/1999-in-tv", "/person", "/person/bryan",
        "/u", "/u/..%2Fme", "/u/juno/favorites", "/u/juno/library/unknown",
        "/u/juno/stats", "/u/juno/stats/1999", "/u/juno/stats/2026/card",
    ])
    func aPageOnlyTheWebsiteHasIsNone(_ path: String) throws {
        #expect(try place(path) == nil)
    }

    /// What the app's own Share sends comes back to the page it was sent from
    @Test func whatTheAppSharesOpensTheSamePage() throws {
        #expect(try place(Series.webPath(136_315, series: nil)) == .series(136_315))
        #expect(try place(PersonPage.webPath(17_419, page: nil)) == .person(17_419))
        let series = try Fixture.decode(Series.self, "app/series/the-bear.json")
        #expect(try place(Series.webPath(series.id, series: series)) == .series(series.id))
    }

    @MainActor
    @Test func aLinkWaitsForTheShellSignedOutToo() async throws {
        let h = Harness()
        let model = h.model()
        let link = try #require(URL(string: "https://www.tvseri.es/287238/furious"))
        #expect(model.phase == .signedOut)

        #expect(model.tapped(link))
        #expect(model.tappedPlace == .series(287_238))
        model.openedTappedPlace()

        #expect(!model.tapped(try #require(URL(string: "https://www.tvseri.es/discover"))))
        #expect(model.tappedPlace == nil)
    }

    /// Under "Update tvseri.es" nothing else shows: the browser has the page.
    @MainActor
    @Test func aLinkGoesToTheBrowserWhileTheAppNeedsAnUpdate() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (426, ["Content-Type": "application/json"], Data(#"{"error":"UpgradeRequired"}"#.utf8)) }
        let model = h.model()
        await model.refresh()
        #expect(model.phase == .updateRequired)

        #expect(!model.tapped(try #require(URL(string: "https://www.tvseri.es/287238/furious"))))
        #expect(model.tappedPlace == nil)
    }
}
