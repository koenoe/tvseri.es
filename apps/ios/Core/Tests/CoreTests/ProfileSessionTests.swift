@testable import Core
import Foundation
import Synchronization
import Testing

/// What a profile page shows as its reads land: pages that split a day, years
/// switched mid-load, a query changed while a page was out, a part of an
/// answer this build can't read, and the lanes' own marks.
@MainActor
struct ProfileSessionTests {
    // MARK: - Fixtures

    private static func object(_ path: String) throws -> [String: Any] {
        try #require(JSONSerialization.jsonObject(with: Contract.data(path)) as? [String: Any])
    }

    private static func data(_ object: [String: Any]) throws -> Data {
        try JSONSerialization.data(withJSONObject: object)
    }

    // MARK: - Before the member is known

    /// The Library draws its pages on an unnamed session until `me` lands:
    /// it reads nothing (no `/u//…`), so no page shows a failed state.
    @Test func anUnnamedSessionReadsNothing() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let paths = Mutex([String]())
        await h.server.answerAPI { request in
            paths.withLock { $0.append(request.url?.path() ?? "") }
            return (404, [:], Data())
        }

        let session = ProfileSession(username: "", region: "GB")
        #expect(session.isUnnamed)
        await session.loadOverview(model: model)
        await session.loadLibrary(model: model, shelf: .watching)
        await session.selectShelf(.finished, model: model)
        await session.loadCalendar(model: model)
        await session.loadHistory(model: model)
        await session.loadCircle(model: model)
        await session.loadStats(model: model)

        #expect(paths.withLock { $0 }.filter { $0.contains("/u/") }.isEmpty)
        #expect(session.overviewError == nil)
        #expect(session.libraryError == nil)
    }

    /// The Library's Filter sheet: Reset puts the shelf back as it opens,
    /// on the same shelf, and reads it without a status, sort or query.
    @Test func resetPutsTheShelfBackAsItOpens() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try Contract.data("app/profile-library/owner.json")
        let queries = Mutex([String]())
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/u/alex/library" else { return (404, [:], Data()) }
            queries.withLock { $0.append(request.url?.query() ?? "") }
            return (200, [:], answer)
        }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.selectShelf(.watching, model: model)
        await session.loadLibrary(model: model, filter: .snoozed, sort: "az", q: "bear")
        let filtered = try #require(queries.withLock { $0.last })
        #expect(filtered.contains("filter=snoozed") && filtered.contains("sort=az") && filtered.contains("q=bear"))

        await session.resetLibraryFilters(model: model)
        #expect(session.libraryShelf == .watching)
        #expect(session.libraryFilter == nil)
        #expect(session.libraryQuery.isEmpty)
        let last = try #require(queries.withLock { $0.last })
        #expect(last.contains("shelf=watching"))
        #expect(!last.contains("filter="))
        #expect(!last.contains("sort="))
        #expect(!last.contains("q="))
    }

    /// Letters typed while a Find is being read are the field's newest: the
    /// answer to the letters before them never writes over them.
    @Test func lettersTypedWhileAFindIsReadStay() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try Fixture.data("app/profile-library/owner.json") { $0["q"] = "be" }
        await h.server.answerAPI { _ in (200, [:], answer) }
        let gate = ManualGate()
        await h.server.onAPIRequest { await gate.wait() }

        let session = ProfileSession(username: "alex", region: "GB")
        let find = Task { await session.loadLibrary(model: model, q: "be") }
        await gate.waitUntilEntered()
        session.libraryQuery = "bear"
        await gate.release()
        await find.value

        #expect(session.library?.q == "be")
        #expect(session.libraryQuery == "bear")
    }

    /// The server answers the trimmed query; the space between two words
    /// stays in the field.
    @Test func aFindKeepsTheSpaceBeforeItsNextWord() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try Fixture.data("app/profile-library/owner.json") { $0["q"] = "the" }
        await h.server.answerAPI { _ in (200, [:], answer) }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadLibrary(model: model, q: "the ")

        #expect(session.library?.q == "the")
        #expect(session.libraryQuery == "the ")
    }

    /// A member's shelf: Reset drops the New to you / You both lens too.
    @Test func resetDropsAMembersLens() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        // The recorded answer is a Watching shelf; the server answers the
        // shelf asked for.
        var json = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-library/owner.json")) as? [String: Any])
        json["shelf"] = "favourites"
        let answer = try JSONSerialization.data(withJSONObject: json)
        let queries = Mutex([String]())
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/u/mara/library" else { return (404, [:], Data()) }
            queries.withLock { $0.append(request.url?.query() ?? "") }
            return (200, [:], answer)
        }

        let session = ProfileSession(username: "mara", region: "GB")
        await session.selectShelf(.favourites, withFilter: .new, model: model)
        #expect(try #require(queries.withLock { $0.last }).contains("with=new"))

        await session.resetLibraryFilters(model: model)
        #expect(session.libraryWith == nil)
        #expect(session.libraryShelf == .favourites)
        #expect(!(try #require(queries.withLock { $0.last }).contains("with=")))
    }

    // MARK: - History pages

    @Test func aDaySplitByThePageBoundaryBecomesOneRowWithBothHalves() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let first = try Self.object("app/profile-history/owner.json")
        let months = try #require(first["months"] as? [[String: Any]])
        var month = months[0]
        var day = try #require((month["days"] as? [[String: Any]])?.first)
        var row = try #require((day["rows"] as? [[String: Any]])?.first)
        let rowKey = try #require(row["key"] as? String)
        let headEpisode = try #require((row["episodes"] as? [[String: Any]])?.first)
        // The rest of that day: the episode before it, on the next page.
        var earlier = headEpisode
        earlier["episode"] = 0
        earlier["code"] = "S02E00"
        earlier["key"] = "2:0:1794434400000"
        earlier["runtimeText"] = "1h 2m"
        earlier["runtimeMinutes"] = 62
        row["episodes"] = [earlier]
        row["runtimeText"] = "1h 2m"
        row["runtimeMinutes"] = 62
        row["range"] = "S02E00"
        day["rows"] = [row]
        month["days"] = [day]
        var next = first
        next["months"] = [month]
        next["nextCursor"] = NSNull()

        let firstData = try Self.data(first)
        let nextData = try Self.data(next)
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/u/alex/history" else { return (404, [:], Data()) }
            let query = request.url?.query() ?? ""
            return (200, [:], query.contains("cursor=") ? nextData : firstData)
        }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)
        await session.loadMoreHistory(model: model)

        let rows = try #require(session.history?.months.first?.days.first?.rows)
        let merged = try #require(rows.first { $0.key == rowKey })
        #expect(rows.filter { $0.key == rowKey }.count == 1)
        #expect(merged.episodes.map(\.code) == ["S02E00", "S02E01"])
        #expect(merged.countText == "2 episodes")
        #expect(merged.episodeTitle == nil)
        #expect(merged.range == "S02E00–E01")
        #expect(merged.runtimeMinutes == 120)
        #expect(merged.runtimeText == "2h")
        #expect(merged.bulk)
        #expect(session.history?.nextCursor == nil)
    }

    @Test func aHistoryPageForTheOldFilterLandsNowhere() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let first = try Self.object("app/profile-history/owner.json")
        var filtered = first
        filtered["nextCursor"] = NSNull()
        filtered["months"] = Array((first["months"] as? [[String: Any]] ?? []).prefix(1))
        let firstData = try Self.data(first)
        let filteredData = try Self.data(filtered)
        let gate = ManualGate()

        await h.server.answerAPI { request in
            let query = request.url?.query() ?? ""
            if query.contains("from=") { return (200, [:], filteredData) }
            return (200, [:], firstData)
        }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)
        #expect(session.history?.nextCursor != nil)

        await h.server.onAPIRequest { await gate.wait() }
        async let staleMore: Void = session.loadMoreHistory(model: model)
        await gate.waitUntilEntered()
        await h.server.onAPIRequest {}
        await session.loadHistory(model: model, from: .netflixSync)
        await gate.release()
        await staleMore

        #expect(session.historyFrom == .netflixSync)
        #expect(session.history?.months.count == 1)
        #expect(session.history?.nextCursor == nil)
        #expect(!session.loadingMoreHistory)
    }

    // MARK: - Library pages

    @Test func aLibraryPageForTheOldShelfLandsNowhereAndNeverBlocksTheNewOne() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        var watching = try Self.object("app/profile-library/owner.json")
        watching["nextCursor"] = "c1"
        var watchlist = watching
        watchlist["shelf"] = "watchlist"
        watchlist["title"] = "Watchlist"
        watchlist["nextCursor"] = NSNull()
        let watchingData = try Self.data(watching)
        let watchlistData = try Self.data(watchlist)
        let gate = ManualGate()

        await h.server.answerAPI { request in
            let query = request.url?.query() ?? ""
            return (200, [:], query.contains("shelf=watchlist") ? watchlistData : watchingData)
        }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadLibrary(model: model, shelf: .watching)
        let watchlistCount = session.library?.items.count ?? 0

        await h.server.onAPIRequest { await gate.wait() }
        async let staleMore: Void = session.loadMoreLibrary(model: model)
        await gate.waitUntilEntered()
        await h.server.onAPIRequest {}
        await session.selectShelf(.watchlist, model: model)
        #expect(!session.loadingMoreLibrary, "the old shelf's page must not hold back the new shelf's")
        await gate.release()
        await staleMore

        #expect(session.library?.shelf == .watchlist)
        #expect(session.library?.items.count == watchlistCount)
        #expect(!session.loadingMoreLibrary)
    }

    // MARK: - Stats years

    @Test func switchingYearsNeverShowsTheOldYearAndAFailedYearSaysSo() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let statsData = try Contract.data("app/profile-stats/year.json")
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/u/lena/stats/2025": (200, [:], statsData)
            default: (503, [:], Data())
            }
        }

        let session = ProfileSession(username: "lena", region: "GB", currentYear: 2026)
        await session.loadStats(year: 2025, model: model)
        #expect(session.stats?.year == 2025)

        await session.loadStats(year: 2024, model: model)
        #expect(session.selectedStatsYear == 2024)
        #expect(session.stats == nil, "2025's numbers must not stand in for 2024")
        #expect(session.statsError != nil)
        #expect(session.anyStats?.year == 2025, "the picker keeps its years")
        #expect(session.identity != nil)

        await session.loadStats(year: 2025, model: model)
        #expect(session.stats?.year == 2025)
        #expect(session.statsError == nil)
    }

    /// A year picked again after its read failed is its ghosts from the
    /// pick on, never a frame of its old Try again before the new read
    /// starts; the pick is the selected year at once.
    @Test func pickingAYearSelectsItAtOnceWithoutItsOldFailure() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (503, [:], Data()) }

        let session = ProfileSession(username: "lena", region: "GB", currentYear: 2026)
        await session.loadStats(year: 2024, model: model)
        #expect(session.statsError != nil)
        await session.loadStats(year: 2026, model: model)

        let gate = ManualGate()
        await h.server.onAPIRequest { await gate.wait() }
        let read = session.pickStatsYear(2024, model: model)
        #expect(session.selectedStatsYear == 2024)
        #expect(session.statsError == nil, "the old failure shows until the new read starts")
        await gate.waitUntilEntered()
        #expect(session.loadingStats)
        await gate.release()
        await read.value
    }

    // MARK: - One part this build can't read

    @Test func anOverviewLaneThatDoesNotDecodeIsNilAndTheRestStays() throws {
        var overview = try Self.object("app/profile-overview/owner.json")
        var owner = try #require(overview["owner"] as? [String: Any])
        owner["almostDone"] = ["items": "not a list"]
        overview["owner"] = owner
        var recent = try #require(overview["recentlyWatched"] as? [[String: Any]])
        recent[1] = ["seriesId": "broken"]
        overview["recentlyWatched"] = recent
        overview["favourites"] = 7

        let decoded = try JSONDecoder().decode(ProfileOverview.self, from: Self.data(overview))
        #expect(decoded.owner?.almostDone == nil)
        #expect(decoded.owner?.catchingUp != nil)
        #expect(decoded.owner?.upNext != nil)
        #expect(decoded.favourites == nil)
        #expect(decoded.recentlyWatched?.count == recent.count - 1)
        #expect(decoded.identity.isOwner)
    }

    @Test func aStatsSectionThatDoesNotDecodeIsNil() throws {
        var stats = try Self.object("app/profile-stats/year.json")
        stats["glance"] = ["tiles": 3]

        let decoded = try JSONDecoder().decode(ProfileStats.self, from: Self.data(stats))
        #expect(decoded.glance == nil)
        #expect(decoded.shows != nil)
        #expect(decoded.everyDay != nil)
        #expect(decoded.year == 2025)
    }

    @Test func aLibraryTileOrCountsThatDoNotDecodeLeaveTheShelf() throws {
        var library = try Self.object("app/profile-library/owner.json")
        var items = try #require(library["items"] as? [[String: Any]])
        items[0]["id"] = "broken"
        library["items"] = items
        library["counts"] = ["all": "many"]

        let decoded = try JSONDecoder().decode(ProfileLibrary.self, from: Self.data(library))
        #expect(decoded.items.count == items.count - 1)
        #expect(decoded.counts == nil)
        #expect(decoded.shelf == .watching)
    }

    @Test func aHistoryRowOrJumpThatDoesNotDecodeLeavesTheDiary() throws {
        var history = try Self.object("app/profile-history/owner.json")
        var months = try #require(history["months"] as? [[String: Any]])
        var days = try #require(months[0]["days"] as? [[String: Any]])
        let rowsBefore = (days[0]["rows"] as? [[String: Any]])?.count ?? 0
        days[0]["rows"] = [["key": 1]] + (days[0]["rows"] as? [[String: Any]] ?? [])
        months[0]["days"] = days
        history["months"] = months
        history["jump"] = ["years": "none"]

        let decoded = try JSONDecoder().decode(ProfileHistory.self, from: Self.data(history))
        #expect(decoded.months.count == months.count)
        #expect(decoded.months.first?.days.first?.rows.count == rowsBefore)
        #expect(decoded.jump.years.isEmpty)
    }

    /// The other side of decoding part by part: every part today's server
    /// sends decodes, so a model that drifts from the contract fails here
    /// instead of shipping as a failed block that never goes away.
    @Test func everyPartOfTodaysAnswersDecodes() throws {
        func present(_ object: [String: Any], _ key: String) -> Bool {
            object[key].map { !($0 is NSNull) } ?? false
        }
        let decoder = JSONDecoder()

        for file in try Contract.files("app", "profile-overview") {
            let json = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
            let overview = try decoder.decode(ProfileOverview.self, from: Data(contentsOf: file))
            let name = file.lastPathComponent
            #expect(present(json, "favourites") == (overview.favourites != nil), "\(name): favourites")
            #expect(overview.recentlyWatched?.count == (json["recentlyWatched"] as? [Any])?.count, "\(name): recentlyWatched")
            #expect(present(json, "yearSoFar") == (overview.yearSoFar != nil), "\(name): yearSoFar")
            if let owner = json["owner"] as? [String: Any], let decoded = overview.owner {
                let parts: [(String, Bool)] = [
                    ("almostDone", decoded.almostDone != nil), ("catchingUp", decoded.catchingUp != nil),
                    ("circle", decoded.circle != nil), ("comingUp", decoded.comingUp != nil),
                    ("outNow", decoded.outNow != nil), ("setup", decoded.setup != nil),
                    ("paused", decoded.paused != nil), ("pickOne", decoded.pickOne != nil),
                    ("seasonLedger", decoded.seasonLedger != nil), ("upNext", decoded.upNext != nil),
                ]
                for (key, decodedPart) in parts {
                    #expect(present(owner, key) == decodedPart, "\(name): owner.\(key)")
                }
            }
            if let visitor = json["visitor"] as? [String: Any], let decoded = overview.visitor {
                let parts: [(String, Bool)] = [
                    ("alsoWatching", decoded.alsoWatching != nil), ("bothWatch", decoded.bothWatch != nil),
                    ("match", decoded.match != nil), ("tasteSplit", decoded.tasteSplit != nil),
                    ("watchingNow", decoded.watchingNow != nil), ("watchlist", decoded.watchlist != nil),
                ]
                for (key, decodedPart) in parts {
                    #expect(present(visitor, key) == decodedPart, "\(name): visitor.\(key)")
                }
            }
        }

        for file in try Contract.files("app", "profile-stats") {
            let json = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
            let stats = try decoder.decode(ProfileStats.self, from: Data(contentsOf: file))
            let name = file.lastPathComponent
            let parts: [(String, Bool)] = [
                ("biggestNight", stats.biggestNight != nil), ("countries", stats.countries != nil),
                ("everyDay", stats.everyDay != nil), ("finished", stats.finished != nil),
                ("firstAndLast", stats.firstAndLast != nil), ("glance", stats.glance != nil),
                ("newOrBack", stats.newOrBack != nil), ("services", stats.services != nil),
                ("shows", stats.shows != nil), ("when", stats.when != nil),
            ]
            for (key, decodedPart) in parts {
                #expect(present(json, key) == decodedPart, "\(name): \(key)")
            }
            #expect(stats.genres?.count == (json["genres"] as? [Any])?.count, "\(name): genres")
            #expect(stats.popularUnwatched?.count == (json["popularUnwatched"] as? [Any])?.count, "\(name): popularUnwatched")
            #expect(stats.years.count == (json["years"] as? [Any])?.count, "\(name): years")
        }

        for file in try Contract.files("app", "profile-library") {
            let json = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
            let library = try decoder.decode(ProfileLibrary.self, from: Data(contentsOf: file))
            let name = file.lastPathComponent
            #expect(library.items.count == (json["items"] as? [Any])?.count, "\(name): items")
            #expect(library.counts != nil, "\(name): counts")
            #expect(present(json, "empty") == (library.empty != nil), "\(name): empty")
            #expect(present(json, "bulkAction") == (library.bulkAction != nil), "\(name): bulkAction")
        }

        for file in try Contract.files("app", "profile-history") {
            let json = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
            let history = try decoder.decode(ProfileHistory.self, from: Data(contentsOf: file))
            let name = file.lastPathComponent
            let months = json["months"] as? [[String: Any]] ?? []
            let rows = months.flatMap { ($0["days"] as? [[String: Any]] ?? []).flatMap { $0["rows"] as? [Any] ?? [] } }
            #expect(history.months.flatMap { $0.days.flatMap(\.rows) }.count == rows.count, "\(name): rows")
            #expect(present(json, "cameFrom") == (history.cameFrom != nil), "\(name): cameFrom")
            let years = (json["jump"] as? [String: Any])?["years"] as? [Any]
            #expect(history.jump.years.count == years?.count, "\(name): jump")
        }
    }

    // MARK: - Lane marks

    @Test func aLaneMarkCoversItsEpisodeNotTheSeriesNextOne() async throws {
        let backend = FakeSeriesBackend()
        let store = SeriesStore(backend: backend)
        let marked = Episode.Ref(seasonNumber: 2, episodeNumber: 7)

        let press = Task { await store.press(990001, .toggle(.open(marked))) }
        await backend.until(sent: 1)

        #expect(store.isWatched(marked, of: 990001))
        // The reloaded Overview's next episode for the same series.
        #expect(!store.isWatched(Episode.Ref(seasonNumber: 2, episodeNumber: 8), of: 990001))
        #expect(!store.isWatched(marked, of: 990002))

        // Taken back when it fails.
        await backend.fail()
        _ = await press.value
        #expect(!store.isWatched(marked, of: 990001))
    }
}

/// The Library's selection stops where one bulk command does (web
/// `selection.ts`, `BULK_LIBRARY_MAX`), so a bulk write never sends more.
struct LibrarySelectionTests {
    @Test func theFiftyFirstTapIsCappedAndAFreedPlaceTakesAgain() {
        var selection = LibrarySelection()
        for id in 1...LibrarySelection.max {
            #expect(selection.toggle(id) == .added)
        }
        #expect(selection.toggle(LibrarySelection.max + 1) == .capped)
        #expect(selection.count == LibrarySelection.max)
        #expect(!selection.contains(LibrarySelection.max + 1))

        #expect(selection.toggle(1) == .removed)
        #expect(selection.toggle(LibrarySelection.max + 1) == .added)
        #expect(selection.count == LibrarySelection.max)
        #expect(LibrarySelection.cappedMessage == "Up to 50 at a time")
    }

    @MainActor
    @Test func aBulkOfMoreThanTheRouteTakesIsNeverSent() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let bulkData = try Contract.data("app/profile-bulk/favourites-add.json")
        let bulkCalls = Mutex(0)
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/me/library/bulk" else { return (404, [:], Data()) }
            bulkCalls.withLock { $0 += 1 }
            return (200, [:], bulkData)
        }

        let session = ProfileSession(username: "alex", region: "GB")
        let tooMany = await session.applyBulk(action: .stop, seriesIds: Array(1...(LibrarySelection.max + 1)), model: model)
        #expect(tooMany == nil)
        #expect(bulkCalls.withLock { $0 } == 0)

        let full = await session.applyBulk(action: .stop, seriesIds: Array(1...LibrarySelection.max), model: model)
        #expect(full != nil)
        #expect(bulkCalls.withLock { $0 } == 1)
    }

    /// The Paused lane's Undo of Stop all: one bulk `unstop`, as the web's
    /// (`bulk.ts`), never a write per series; each series' stop ends at once.
    @MainActor
    @Test func undoOfStopAllIsOneBulkUnstop() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = Data(try String(decoding: Contract.data("app/profile-bulk/favourites-add.json"), as: UTF8.self)
            .replacingOccurrences(of: #""updatedCount": 1"#, with: #""updatedCount": 2"#).utf8)
        let requests = Mutex([URLRequest]())
        await h.server.answerAPI { request in
            requests.withLock { $0.append(request) }
            return (200, [:], answer)
        }
        var stopped = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        stopped.remote.stop.latched = true
        model.seriesStore.seed(11, me: stopped)
        model.seriesStore.seed(12, me: stopped)

        let session = ProfileSession(username: "alex", region: "GB")
        let result = await session.applyBulk(action: .unstop, seriesIds: [11, 12], model: model)

        #expect(result?.updatedCount == 2)
        let sent = requests.withLock { $0 }
        #expect(sent.map { $0.url?.path() } == ["/api/app/me/library/bulk"])
        let body = try JSONSerialization.jsonObject(with: sent.first?.httpBody ?? Data()) as? NSDictionary
        #expect(body == ["action": "unstop", "seriesIds": [11, 12]])
        #expect(model.seriesStore.existing(11)?.me?.remote.stop.latched == false)
        #expect(model.seriesStore.existing(12)?.me?.remote.stop.latched == false)
    }
}
