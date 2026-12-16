import Core
import Foundation
import Testing

/// The words the server now sends for every welcome string the app used to
/// hard-code (92034a6bf), and the region the suggestions are asked for.
struct WelcomeCopyContractTests {
    private static func welcome() throws -> Welcome {
        try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
    }

    @Test func theWelcomeCarriesEveryWordTheAppShows() throws {
        let w = try Self.welcome()
        #expect(w.actions.doneForNow == "Done for now")
        #expect(w.actions.finishWithoutConnecting == "Skip & finish")
        #expect(!w.actions.offline.isEmpty)
        #expect(w.region.code == "GB")
        #expect(w.region.changeLabel.contains("{country}"))
        #expect(w.region.dropped.one.contains("{services}"))
        #expect(w.region.dropped.many.contains("{country}"))
        #expect(w.region.line.contains("{origin}"))
        #expect(!w.region.fromAccount.isEmpty && !w.region.fromDevice.isEmpty)
        #expect(!w.region.change.isEmpty && !w.region.failed.isEmpty && !w.region.popular.isEmpty)
        #expect(!w.search.searching.isEmpty && !w.search.retry.isEmpty)
        #expect(!w.search.error.isEmpty && !w.search.errorBody.isEmpty)
        #expect(!w.search.offline.isEmpty && !w.search.offlineBody.isEmpty)
        #expect(!w.search.moreFailed.isEmpty && !w.search.suggestionsFailed.isEmpty)
        #expect(w.states.upTo == "Up to {code}")
        #expect(w.states.upToSeason == "Up to S{n}")
        #expect(w.search.result == "1 result")
        #expect(Welcome.fill(w.search.results, ["n": "3"]) == "3 results")
        #expect(Welcome.fill(w.watched.seasons, ["title": "Severance"]) == "Severance: seen up to a season")
        #expect(w.history.onProfile.contains("{n}"))
        #expect(w.username.address == "tvseri.es/u/")
        #expect(!w.username.nothingPicked.isEmpty && !w.username.taken.isEmpty)
        #expect(w.username.picked.watching.contains("{n}"))
        #expect(w.username.picked.caughtUp.contains("{n}"))
        #expect(w.username.picked.watchlist.contains("{n}"))
        #expect(w.watched.pickSeason == "Pick a season")
        #expect(w.watched.stoppedAfter == "Stopped after {label}")
        #expect(w.watched.stoppedPartWay == "Stopped part way\u{2026}")
        #expect(w.watched.stopNote.contains("Stopped"))
        #expect(!w.watching.upTo.title.isEmpty && !w.watching.upTo.body.isEmpty)
        #expect(!w.watching.upTo.failed.isEmpty)
        #expect(w.watching.upTo.notOut.contains("{n}"))
        #expect(w.watching.upTo.outOn.contains("{date}"))
    }

    /// Strict like the server's schema: an answer without the Stopped
    /// words isn't one this build reads.
    @Test(arguments: ["stoppedAfter", "stoppedPartWay", "stopNote"])
    func aWelcomeWithoutTheStopWordsDoesNotDecode(_ key: String) throws {
        var json = try #require(JSONSerialization.jsonObject(with: Contract.data("app/welcome/new-member.json")) as? [String: Any])
        var watched = try #require(json["watched"] as? [String: Any])
        watched[key] = nil
        json["watched"] = watched
        let data = try JSONSerialization.data(withJSONObject: json)
        #expect(throws: DecodingError.self) { try JSONDecoder().decode(Welcome.self, from: data) }
    }

    /// Strict like the server's schema: the welcome isn't on main, so no
    /// older server answers without these.
    @Test func aWelcomeWithoutTheNewWordsDoesNotDecode() throws {
        var json = try #require(JSONSerialization.jsonObject(with: Contract.data("app/welcome/new-member.json")) as? [String: Any])
        json["states"] = nil
        let data = try JSONSerialization.data(withJSONObject: json)
        #expect(throws: DecodingError.self) { try JSONDecoder().decode(Welcome.self, from: data) }
    }

    /// The suggestions route is public and kept by the CDN on its raw URL:
    /// no token, the region upper case, the services sorted once each, and
    /// only on the lists whose order reads them (the server's
    /// `SERVICE_LISTS`), so Top rated and Trending are one copy per region.
    @Test(arguments: [
        (WelcomeList.watching, ["watching", "2", "GB", "8,119,337"]),
        (.onYourServices, ["on-your-services", "2", "GB", "8,119,337"]),
        (.topRated, ["top-rated", "2", "GB"]),
        (.trending, ["trending", "2", "GB"]),
    ])
    func suggestionsAreAskedPubliclyByWhatTheirListReads(_ list: WelcomeList, _ values: [String]) {
        let catalogue = WelcomeCatalogue(region: "gb", services: [337, 8, 119, 8])
        let screen = Screen<WelcomeSuggestions>.welcomeSuggestions(list, page: 2, catalogue: catalogue)

        #expect(screen.access == .public)
        #expect(screen.queryItems.map(\.name) == Array(["list", "page", "region", "services"].prefix(values.count)))
        #expect(screen.queryItems.map(\.value) == values)
        #expect(!screen.persists)

        // The key follows the query: other services, the same copy when
        // the list doesn't read them.
        let other = Screen<WelcomeSuggestions>.welcomeSuggestions(list, page: 2, catalogue: WelcomeCatalogue(region: "GB", services: [8]))
        #expect((other.key == screen.key) == !list.readsServices)
    }

    @Test func aFirstPageWithoutServicesPersists() {
        let none = Screen<WelcomeSuggestions>.welcomeSuggestions(.watching, catalogue: WelcomeCatalogue(region: "NL", services: []))
        #expect(none.queryItems.map(\.name) == ["list", "page", "region"])
        #expect(none.persists)
    }

    /// A search is asked by its words alone: the same answer in every region.
    @Test func aSearchIsAskedByItsWordsAlone() {
        let search = Screen<WelcomeSuggestions>.welcomeSearch("bear")
        #expect(search.access == .public)
        #expect(search.queryItems.map(\.name) == ["q"])
        #expect(search.queryItems.map(\.value) == ["bear"])
        #expect(search.key == "welcome-search-bear")
    }

    @Test func everyOrderOfTheSameServicesIsOneCatalogue() {
        var rng = SeededGenerator(seed: 6433)
        for _ in 0..<500 {
            let ids = (0..<Int.random(in: 0...8, using: &rng)).map { _ in Int.random(in: 1...400, using: &rng) }
            let a = WelcomeCatalogue(region: "gb", services: ids)
            let b = WelcomeCatalogue(region: "GB", services: ids.shuffled(using: &rng) + ids.prefix(1))
            #expect(a == b)
            #expect(a.services == Array(Set(ids)).sorted())
        }
    }

    /// The settings-services answer names every country once (76ed7a685
    /// dropped the alias codes UK, DY, HV, NH, RH, VD): the region picker and
    /// a region switch's name lookup each find one.
    @Test func theRegionPickerListsEveryCountryOnce() throws {
        for file in try Contract.files("app", "settings-services") {
            let page = try JSONDecoder().decode(SettingsServices.self, from: Data(contentsOf: file))
            #expect(Set(page.countries.map(\.code)).count == page.countries.count, "\(file.lastPathComponent)")
            #expect(Set(page.countries.map(\.name)).count == page.countries.count, "\(file.lastPathComponent)")
            #expect(!page.countries.contains { ["UK", "DY", "HV", "NH", "RH", "VD"].contains($0.code) })
        }
    }
}
