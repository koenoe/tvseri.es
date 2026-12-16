@testable import Core
import Foundation
import Testing

/// The welcome card's answers as the marking path writes them, undated
/// (the web's `lib/welcome/answers.ts` `writeFor`).
struct WelcomeAnswerTests {
    private static func episode(_ season: Int, _ number: Int, _ mark: EpisodeMark) -> SeriesHistory.EpisodeItem {
        .init(
            airDate: "2024-01-01", airDateText: "Jan 1", code: String(format: "S%02dE%02d", season, number),
            dateUnknown: mark == .undated, episodeNumber: number, mark: mark, source: nil, title: "E\(number)",
            watchedAt: mark == .watched ? 1_704_110_400_000 : nil
        )
    }

    /// Two aired seasons of three, a third with one aired and one to come,
    /// and specials; `watched` marks episodes by ref.
    private static func history(watched: Set<Episode.Ref> = []) -> SeriesHistory {
        func group(_ season: Int, _ marks: [EpisodeMark]) -> SeriesHistory.SeasonGroup {
            let episodes = marks.enumerated().map { index, mark in
                let ref = Episode.Ref(seasonNumber: season, episodeNumber: index + 1)
                return episode(season, index + 1, watched.contains(ref) ? .undated : mark)
            }
            return .init(
                airedCount: marks.count(where: { $0 != .unaired }), episodes: episodes, name: "Season \(season)",
                seasonNumber: season, skippedCount: 0, watchedCount: episodes.count(where: \.isWatched)
            )
        }
        return SeriesHistory(
            airedCount: 7,
            neverAskBefore: true,
            seasons: [group(0, [.open]), group(1, [.open, .open, .open]), group(2, [.open, .open, .open]), group(3, [.open, .unaired])],
            watchedCount: watched.count
        )
    }

    private static func ref(_ season: Int, _ episode: Int) -> Episode.Ref {
        Episode.Ref(seasonNumber: season, episodeNumber: episode)
    }

    @Test func justStartedMarksTheFirstAiredEpisodeAloneUndated() throws {
        let plan = try #require(Self.history().welcomePlan(.started, watchlisted: false))
        #expect(plan.commands == [.markEpisodes([.init(ref: Self.ref(1, 1), when: .unknown)])])
    }

    /// The welcome offers no date, so its toast names none: the press asks
    /// the server to leave the date words out (the web's `omitWhen`).
    @Test func anUpToAnswerAsksForAToastWithoutADate() throws {
        let plan = try #require(Self.history().welcomePlan(.upTo(Self.ref(2, 2)), watchlisted: false))
        #expect(plan.inputs.first?.via == .markUpTo(Self.ref(2, 2), when: .unknown, omitWhen: true))
        let posted = try JSONSerialization.jsonObject(with: JSONEncoder().encode(plan.inputs.first?.via)) as? [String: Any]
        #expect(posted?["omitWhen"] as? Bool == true)
        // the series page's own press keeps its date words
        let page = try JSONSerialization.jsonObject(with: JSONEncoder().encode(MarkVia.markUpTo(Self.ref(2, 2), when: .now))) as? [String: Any]
        #expect(page?["omitWhen"] == nil)
    }

    @Test func imUpToMarksItAndEverythingBeforeItUndated() throws {
        let plan = try #require(Self.history().welcomePlan(.upTo(Self.ref(2, 2)), watchlisted: false))
        #expect(plan.commands == [.markEpisodes([1, 2, 3].map { .init(ref: Self.ref(1, $0), when: .unknown) } + [1, 2].map { .init(ref: Self.ref(2, $0), when: .unknown) })])
    }

    @Test func seenItAllMarksTheWholeSeriesUndated() throws {
        let plan = try #require(Self.history().welcomePlan(.seenAll, watchlisted: false))
        #expect(plan.commands == [.markScope(seasonNumber: nil, when: .unknown)])
    }

    /// Watched is history: a season stop is stopped after that season's
    /// last aired episode, in one write; the last aired season is All of it.
    @Test func aSeasonStopIsStoppedAfterItsEndAndTheLastSeasonIsAllOfIt() throws {
        let history = Self.history()
        #expect(history.seasonsToOffer == [1, 2, 3])
        let first = try #require(history.welcomePlan(.season(1), watchlisted: false))
        #expect(first.commands == [.stopAt(Self.ref(1, 3))])
        let last = try #require(history.welcomePlan(.season(3), watchlisted: false))
        #expect(last.commands == [.markScope(seasonNumber: nil, when: .unknown)])
    }

    /// Stopped part way: one write, whatever is marked already.
    @Test func stoppedPartWayIsOneStopAtTheEpisode() throws {
        let plan = try #require(Self.history(watched: [Self.ref(2, 3)]).welcomePlan(.stoppedAt(Self.ref(1, 2)), watchlisted: true))
        #expect(plan.commands == [.stopAt(Self.ref(1, 2))])
        #expect(plan.inputs.count == 1)
        // the last aired episode is All of it, as the last aired season is
        let last = try #require(Self.history().welcomePlan(.stoppedAt(Self.ref(3, 1)), watchlisted: false))
        #expect(last.commands == [.markScope(seasonNumber: nil, when: .unknown)])
    }

    /// The App API's `stop-at` command, as the marks route reads it.
    @Test func aStopAtPostsItsEpisode() throws {
        let posted = try JSONSerialization.jsonObject(with: JSONEncoder().encode(SeriesMarkInput(.stopAt(Self.ref(1, 5))))) as? [String: Any]
        #expect(posted?["kind"] as? String == "stop-at")
        let upTo = posted?["upTo"] as? [String: Int]
        #expect(upTo == ["seasonNumber": 1, "episodeNumber": 5])
        #expect(posted?["via"] == nil)
        let decoded = try JSONDecoder().decode(SeriesMarkCommand.self, from: Data(#"{"kind":"stop-at","upTo":{"seasonNumber":1,"episodeNumber":5}}"#.utf8))
        #expect(decoded == .stopAt(Self.ref(1, 5)))
    }

    /// Drawn before the answer: up to the episode marked undated, the ones
    /// after unmarked, and the series on Stopped (not Watching).
    @Test func aStopAtIsDrawnAsMarksAndTheStop() throws {
        var history = Self.history(watched: [Self.ref(2, 1), Self.ref(3, 1)])
        SeriesMutations.apply(.stopAt(Self.ref(1, 2)), to: &history)
        let marks = Dictionary(uniqueKeysWithValues: history.regularSeasons.flatMap { season in
            season.episodes.map { (Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: $0.episodeNumber), $0.mark) }
        })
        #expect(marks[Self.ref(1, 1)] == .undated && marks[Self.ref(1, 2)] == .undated)
        #expect(marks[Self.ref(1, 3)] == .open && marks[Self.ref(2, 1)] == .open && marks[Self.ref(3, 1)] == .open)
        #expect(marks[Self.ref(3, 2)] == .unaired)
        let shelves = LibraryPatch().applying(.stopAt(Self.ref(1, 2)), me: nil)
        #expect(shelves.stopped == true && shelves.watching == false && shelves.finished == false && shelves.watchlist == false)
        #expect(SeriesMarkCommand.stopAt(Self.ref(1, 2)).stops)
    }

    @Test func removeUnmarksWhatIsWatchedElseLeavesTheWatchlist() throws {
        let watched = Self.history(watched: [Self.ref(1, 1)])
        let unmark = try #require(watched.welcomePlan(.remove, watchlisted: true))
        #expect(unmark.commands == [.unmarkScope(seasonNumber: nil)])
        let listed = try #require(Self.history().welcomePlan(.remove, watchlisted: true))
        #expect(listed.commands == [.setInList(list: .watchlist, value: false)])
        #expect(Self.history().welcomePlan(.remove, watchlisted: false) == nil)
    }

    @Test func watchlistAddsOnlyWhenNotOnIt() throws {
        let add = try #require(Self.history().welcomePlan(.watchlist, watchlisted: false))
        #expect(add.commands == [.setInList(list: .watchlist, value: true)])
        #expect(Self.history().welcomePlan(.watchlist, watchlisted: true) == nil)
    }

    /// The card's picker asks for an episode on Watching, and on Watched
    /// only for a series of one season ("Stopped part way…"): the web's
    /// `picksEpisode`. Watched offers a stop, and its note, for any series
    /// with a season to offer.
    @Test(arguments: [
        (SetupPart.watching, [Int](), true, false),
        (.watching, [1, 2, 3], true, false),
        (.watched, [1], true, true),
        (.watched, [], false, false),
        (.watched, [1, 2], false, true),
        (.watched, Array(1 ... 9), false, true),
    ])
    func thePickerAsksForAnEpisodeOnWatchingAndForASeriesOfOneSeason(part: SetupPart, seasons: [Int], episode: Bool, stops: Bool) {
        #expect(WelcomeAnswer.picksEpisode(on: part, seasons: seasons) == episode)
        #expect(WelcomeAnswer.stops(on: part, seasons: seasons) == stops)
        #expect(WelcomeAnswer.episode(Self.ref(1, 5), on: part) == (part == .watched ? .stoppedAt(Self.ref(1, 5)) : .upTo(Self.ref(1, 5))))
    }

    /// The tile's words before the states read lands, as the server words
    /// a stop: "Stopped after S4", "Stopped after S01E05", on Stopped.
    @MainActor
    @Test func aStopIsDrawnStoppedInTheServersWords() throws {
        let words = try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
        let season = try #require(WelcomeSession.provisional(.season(4), words: words))
        #expect(season == WelcomeState(kind: .stopped, label: "Stopped after S4"))
        let episode = try #require(WelcomeSession.provisional(.stoppedAt(Self.ref(1, 5)), words: words))
        #expect(episode == WelcomeState(kind: .stopped, label: "Stopped after S01E05"))
        #expect(words.stoppedAfter(season: 2) == "Stopped after S2")
    }

    @Test func nothingAiredOffersNoStartAndNoSeasons() {
        let none = SeriesHistory(airedCount: 0, neverAskBefore: true, seasons: [], watchedCount: 0)
        #expect(none.welcomePlan(.started, watchlisted: false) == nil)
        #expect(none.seasonsToOffer.isEmpty)
    }
}
