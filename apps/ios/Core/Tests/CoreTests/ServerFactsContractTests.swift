import Core
import Foundation
import Testing

/// What the server now words and works out for the app reads as the
/// contract's fixtures carry it: Up next facts, Home's planned sections,
/// every meta fact's icon, the Stats rows' rank and months, and runtimes in
/// minutes.
struct ServerFactsContractTests {
    private func decode<T: Decodable>(_ type: T.Type, _ path: String) throws -> T {
        try JSONDecoder().decode(type, from: Contract.data(path))
    }

    @Test func continueCardsCarryTheirFactsLine() throws {
        let me = try decode(HomeMe.self, "app/home-me/member.json")
        let dexter = try #require(me.continueWatching?.items.first)

        #expect(dexter.facts == [
            UpNextFact(icon: .clock, kind: .runtime, text: "58m"),
            UpNextFact(highlight: true, icon: .onAir, kind: .latest, text: "Latest episode", wideOnly: true),
            UpNextFact(icon: .calendar, kind: .next, text: "Next Tue Nov 17"),
        ])
        #expect(me.continueWatching?.items.allSatisfy { !$0.facts.isEmpty } == true)
    }

    @Test func anUpNextFactOfALaterKindOrIconStillReads() throws {
        let json = #"{"highlight":false,"icon":"sparkles","kind":"rewatch","text":"Second time","wideOnly":false}"#
        let fact = try JSONDecoder().decode(UpNextFact.self, from: Data(json.utf8))

        #expect(fact == UpNextFact(icon: .unknown, kind: .unknown, text: "Second time"))
    }

    @Test func homeMeCarriesTheViewersSectionsInThePagesOrder() throws {
        let me = try decode(HomeMe.self, "app/home-me/member.json")

        #expect(me.sections?.map(\.kind) == [.spotlight, .topPicks, .pickOne, .hiddenGems, .feature, .newThisWeek, .premieres])
        #expect(me.sections?.first { $0.kind == .topPicks }?.title == "Top Picks for November")
    }

    @Test func aMarksPlacementCarriesTheCardsNewFactsLine() throws {
        let result = try decode(SeriesMarkResult.self, "app/series-marks/mark-episodes.json")

        #expect(result.placement?.upNextFacts == [
            UpNextFact(icon: .clock, kind: .runtime, text: "28m"),
            UpNextFact(icon: .season, kind: .left, text: "5 left · 2h 20m"),
        ])
    }

    @Test func everyMetaFactNamesItsIcon() throws {
        let home = try decode(Home.self, "app/home/signed-out.json")
        let pluribus = try #require(home.sections.first?.items.first)
        #expect(pluribus.meta.map(\.icon) == [.calendar, .season, .tag])

        let series = try decode(Series.self, "app/series/the-bear.json")
        #expect(series.meta == [
            Series.MetaFact(icon: .calendar, kind: .date, text: "2022"),
            Series.MetaFact(icon: .season, kind: .seasons, text: "5 seasons"),
            Series.MetaFact(icon: .tag, kind: .genres, text: "Drama, Comedy"),
        ])
        #expect(try JSONDecoder().decode(AppIcon.self, from: Data(#""sparkles""#.utf8)) == .unknown)
    }

    @Test func statsRowsCarryTheirRankAndMonths() throws {
        let stats = try decode(ProfileStats.self, "app/profile-stats/year.json")
        let rows = try #require(stats.shows?.items)
        let traitors = try #require(rows.first)

        #expect(traitors.rank == 0)
        #expect(traitors.months == "Jan – Feb")
        #expect(rows.first { $0.title == "Billions" }?.rank == 1)
        #expect(Set(rows.map(\.rank)) == Set(rows.indices))
    }

    @Test func episodeTilesAndHistoryCarryTheirMinutes() throws {
        let season = try decode(Season.self, "app/season/next-up.json")
        #expect(season.focus?.episode.runtimeMinutes == 35)
        #expect(season.open.map(\.runtimeMinutes) == [34, 29, 40, 44, 44])

        let history = try decode(ProfileHistory.self, "app/profile-history/owner.json")
        let row = try #require(history.months.first?.days.first?.rows.first)
        #expect(row.runtimeMinutes == 58)
        #expect(row.episodes.map(\.runtimeMinutes) == [58])
    }

    /// The Focus line's "6 left · 3h 46m" adds the server's minutes after a
    /// mark, whatever the tiles' words say.
    @Test func theFocusLineAddsUpTheTilesMinutes() throws {
        var season = try Fixture.decode(Season.self, "app/season/next-up.json") { object in
            func garble(_ tile: inout [String: Any]) { tile["runtime"] = "about half an hour" }
            var open = object["open"] as? [[String: Any]] ?? []
            for index in open.indices { garble(&open[index]) }
            object["open"] = open
            var focus = object["focus"] as? [String: Any] ?? [:]
            var episode = focus["episode"] as? [String: Any] ?? [:]
            garble(&episode)
            focus["episode"] = episode
            object["focus"] = focus
        }

        season.rebalanceAfterLocalMark()

        #expect(season.focus?.left == "6 left in Season 3 · 3h 46m")
    }
}

/// The Up next card draws the server's facts, only the ones its width has
/// room for.
struct UpNextFactsLineTests {
    @Test func aPhonesLineLeavesOutTheWideOnlyFacts() throws {
        let me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        let dexter = try #require(me.continueWatching?.items.first)

        #expect(dexter.facts(wide: true).map(\.text) == ["58m", "Latest episode", "Next Tue Nov 17"])
        #expect(dexter.facts(wide: false).map(\.text) == ["58m", "Next Tue Nov 17"])
    }
}

/// The words the app once held now ride in the answers (`thisWeekHead`,
/// `setup.preview`); the bundled heading is the server's, word for word.
struct WelcomeWordsContractTests {
    @Test(arguments: ["member", "member-synced", "continue-failed"])
    func homeMeCarriesThisWeeksHeading(_ name: String) throws {
        let me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/\(name).json"))

        #expect(me.thisWeekHead == HomeMe.ThisWeekHead.bundled)
    }

    @Test func aHomeMeWithoutTheHeadingKeepsTheBundledOne() throws {
        var json = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/home-me/member.json")) as? [String: Any])
        json["thisWeekHead"] = nil
        let me = try JSONDecoder().decode(HomeMe.self, from: JSONSerialization.data(withJSONObject: json))

        #expect(me.thisWeekHead == .bundled)
    }

    @Test func setupCarriesThePreviewWords() throws {
        let welcome = try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
        let preview = try #require(welcome.setup?.preview)

        #expect(preview == AppSetup.Preview(address: "tvseri.es/u/", available: "Available · yours immediately", code: "S02E05", you: "you"))
        #expect(welcome.actions.step == "Step {n} of {total}")
    }
}
