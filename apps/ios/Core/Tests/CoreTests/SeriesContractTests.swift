import Core
import Foundation
import Testing

/// The series page's answers decode, today's and a later server's: unknown
/// keys are ignored, unknown kinds become `.unknown` and their items are
/// skipped rather than failing the page.
struct SeriesContractTests {
    private func decodeAll<T: Decodable>(_ type: T.Type, _ endpoint: String, _ generation: String) throws {
        let files = try Contract.files(generation, endpoint)
        #expect(!files.isEmpty, "no \(generation)/\(endpoint) fixtures")
        for file in files {
            #expect(throws: Never.self, "\(generation)/\(endpoint)/\(file.lastPathComponent)") {
                try JSONDecoder().decode(T.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test(arguments: ["app", "app-future"])
    func everySeriesAnswerDecodes(_ generation: String) throws {
        try decodeAll(Series.self, "series", generation)
    }

    @Test(arguments: ["app", "app-future"])
    func everySeasonAnswerDecodes(_ generation: String) throws {
        try decodeAll(Season.self, "season", generation)
    }

    @Test(arguments: ["app", "app-future"])
    func everyEpisodeAnswerDecodes(_ generation: String) throws {
        try decodeAll(Episode.self, "episode", generation)
    }

    @Test(arguments: ["app", "app-future"])
    func everyCreditsAnswerDecodes(_ generation: String) throws {
        try decodeAll(Credits.self, "credits", generation)
    }

    @Test(arguments: ["app", "app-future"])
    func everySearchAnswerDecodes(_ generation: String) throws {
        try decodeAll(SearchResults.self, "search", generation)
    }

    @Test(arguments: ["app", "app-future"])
    func everySeriesMeAnswerDecodes(_ generation: String) throws {
        try decodeAll(SeriesMe.self, "series-me", generation)
    }

    @Test(arguments: ["app", "app-future"])
    func everySeriesHistoryAnswerDecodes(_ generation: String) throws {
        try decodeAll(SeriesHistory.self, "series-history", generation)
    }

    /// `/series/:id` in an outage (`sections-outage`): the cast's and the
    /// recommendations' reads failed, each named, the answer `degraded`.
    @Test func anOutageNamesTheSectionsThatFailed() throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/sections-outage.json"))
        #expect(series.castFailed && series.recommendationsFailed && series.degraded)
        let bear = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
        #expect(!bear.castFailed && !bear.recommendationsFailed && !bear.degraded)
    }

    /// A degraded answer never replaces a good kept copy's sections: the
    /// kept cast and recommendations stay, no longer failed.
    @Test func aDegradedAnswerKeepsTheKeptSections() throws {
        let kept = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
        var fresh = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/sections-outage.json"))
        fresh.id = kept.id

        let shown = fresh.merging(kept: kept)

        #expect(shown.cast == kept.cast && !shown.castFailed)
        #expect(shown.recommendations == kept.recommendations && !shown.recommendationsFailed)
        #expect(shown.title == fresh.title)
        // Nothing kept: the failures stand.
        #expect(fresh.merging(kept: nil).castFailed)
    }

    @Test func theBearReadsAsItsKnownValues() throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))

        #expect(series.id == 136315)
        #expect(series.title == "The Bear")
        #expect(series.slug == "the-bear")
        #expect(series.facts == ["2022", "5 seasons", "Drama, Comedy"])
        #expect(series.art.backdropColor == "#29251f")
        #expect(series.cast?.faces.first?.name == "Jeremy Allen White")
        #expect(series.cast?.more == "+20")
        #expect(series.creators.map(\.name) == ["Christopher Storer"])
        #expect(series.imdb?.rating == Series.IMDb.Rating(value: "8.5", votes: "330K"))
        #expect(series.seasons.first?.name == "Season 1")
        #expect(series.seasons.first?.number == 1)
        #expect(series.seasons.first?.sub == "2022 · 8 episodes")
        #expect(series.information.first == Series.Fact(label: "Original title", value: "The Bear"))
    }

    @Test func aSignedOutSeasonHasNoFocusNoWatchedGroupAndFoldsAfterOneTile() throws {
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app/season/signed-out.json"))

        #expect(season.name == "Season 2")
        #expect(season.focus == nil)
        #expect(season.watched == nil)
        #expect(season.open.count == 10)
        #expect(season.open.first?.code == "S02E01")
        #expect(season.open.first?.mark == .open)
        #expect(season.fold == Season.Fold(label: "Show all 10 episodes", narrow: 1, wide: nil))
        #expect(season.facts.last == Season.Last(kind: .clock, text: "6h 9m"))
        #expect(season.line.count == 10)
    }

    @Test func theServersUnknownMarkIsWatchedWithoutADateNotAnUnknownValue() throws {
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app-future/season/new-kinds.json"))

        #expect(season.line.map(\.mark) == [.unknown, .watched, .undated])
        #expect(season.facts.last?.kind == .unknown)
    }

    @Test func aWatchedItemOfANewKindIsSkipped() throws {
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app-future/season/new-kinds.json"))
        let items = try #require(season.watched?.items)

        #expect(items.count == 3)
        #expect(items.allSatisfy { item in
            switch item {
            case .episode, .stack: true
            }
        })
    }

    @Test func aWatchedRecordWordsItsDayAndAWholeRecordStaysWhole() throws {
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app-future/season/new-kinds.json"))
        guard case let .stack(stack) = season.watched?.items.first else {
            Issue.record("the first item is a stack")
            return
        }
        let now = Date(timeIntervalSince1970: 1_794_484_800) // Nov 12, 2026

        #expect(stack.episodes[0].record?.text(now: now) == "Watched Jul 19, 2023")
        #expect(stack.episodes[2].record?.text(now: now) == "Watched · don’t remember when")
    }

    @Test func aSearchWithANewFirstBlockStillDecodes() throws {
        let search = try JSONDecoder().decode(SearchResults.self, from: Contract.data("app-future/search/members.json"))

        #expect(search.first == .unknown)
        #expect(search.query == "@juno")
    }

    @Test func theNotFoundErrorDecodes() throws {
        let body = try JSONDecoder().decode(AppErrorBody.self, from: Contract.data("app/error/not-found.json"))

        #expect(body.error == .notFound)
    }

    @Test func anEpisodeReadsItsNeighboursAndCredits() throws {
        let episode = try JSONDecoder().decode(Episode.self, from: Contract.data("app/episode/signed-out.json"))

        #expect(episode.code == "S02E05")
        #expect(episode.record == nil)
        #expect(episode.credits.map(\.role).prefix(2) == ["Directed by", "Written by"])
        #expect(episode.previous == Episode.Ref(seasonNumber: 2, episodeNumber: 4))
        #expect(episode.next == Episode.Ref(seasonNumber: 2, episodeNumber: 6))
    }

    @Test func seriesMeReadsCircleAndRemoteKeys() throws {
        let me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))

        #expect(me.watchedCount == 21)
        #expect(me.airedCount == 47)
        #expect(me.lists.favourite == true)
        #expect(me.circle.map(\.username) == ["juno", "tamsin", "oskar", "bea"])
        #expect(me.namedCircle(maxNamed: 2).named.map(\.username) == ["juno", "tamsin"])
        #expect(me.namedCircle(maxNamed: 2).rest == 2)
        #expect(me.namedCircle(maxNamed: 1).rest == 3)
        #expect(me.remote.next.episode == Episode.Ref(seasonNumber: 3, episodeNumber: 5))
    }
}
