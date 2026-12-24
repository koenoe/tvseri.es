@testable import Core
import Foundation
import Synchronization
import Testing

@MainActor
struct HomeViewerTests {
    private func sampleHomeMeJSON(
        hiddenIds: [Int],
        watchlistIds: [Int] = [],
        watchedIds: [Int] = [],
        startedIds: [Int]? = []
    ) -> Data {
        let hidden = hiddenIds.map(String.init).joined(separator: ",")
        let watchlist = watchlistIds.map(String.init).joined(separator: ",")
        let watched = watchedIds.map(String.init).joined(separator: ",")
        let startedField = startedIds.map { ids in
            let joined = ids.map(String.init).joined(separator: ",")
            return #""startedIds": [\#(joined)],"#
        } ?? ""
        return Data("""
        {
          "continueWatching": {
            "count": 1,
            "items": [
              {
                "airedCount": 5,
                "airedPercent": 100,
                "backdrop": "https://img.example/bear.jpg",
                "backdropColor": "#223344",
                "code": "S01E05",
                "episode": 5,
                "episodeTitle": "Sheridan",
                "facts": [],
                "hasMoreAiredSeasons": false,
                "lastWatchedAt": 1700000000000,
                "logo": "",
                "logoRatio": null,
                "nextAirDate": "",
                "poster": "",
                "runtime": 30,
                "season": 1,
                "seasonDone": 5,
                "seriesId": 136315,
                "slug": "the-bear",
                "still": "",
                "title": "The Bear",
                "totalCount": 6,
                "toWatch": 1,
                "watchedCount": 5
              }
            ],
            "laneCount": 0
          },
          "day": "2026-06-10",
          "hiddenIds": [\(hidden)],
          "spotlightLines": { "136315": "Season 1 · Episode 5 next" },
          \(startedField)
          "thisWeek": [],
          "watchedIds": [\(watched)],
          "watchlistIds": [\(watchlist)]
        }
        """.utf8)
    }

    /// `/home/me` with Continue watching's and This week's reads failed
    /// (`home-me/continue-failed`): each row says so in its place, and the
    /// device's hint keeps the rows' last shape rather than "none".
    @Test func failedRowsKeepTheirHintAndSaySo() async throws {
        let h = Harness()
        try await h.signIn()
        let member = sampleHomeMeJSON(hiddenIds: [136315], watchlistIds: [], watchedIds: [])
        let failed = try Contract.data("app/home-me/continue-failed.json")
        let answer: (Data) async -> Void = { body in
            await h.server.answerAPI { request in
                request.url?.path() == "/api/app/home/me" ? (200, [:], body) : (404, [:], Data())
            }
        }
        await answer(member)
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        #expect(model.homeViewer.slotHint.topSlot == .continueWatching)

        await answer(failed)
        await model.homeViewer.load(model: model, region: "GB", force: true)

        let me = try #require(model.homeViewer.answer)
        #expect(me.continueWatchingFailed && me.thisWeekFailed)
        #expect(model.homeViewer.slotHint.topSlot == .continueWatching)
        #expect(model.homeViewer.slotHint.continueCount == 1)
    }

    @Test func loadPersistsSlotHintAndIsTrackedHintWorksBeforeLoad() async throws {
        let h = Harness()
        try await h.signIn()
        let homeMeBody = sampleHomeMeJSON(hiddenIds: [136315, 999], watchlistIds: [999], watchedIds: [136315])
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/home/me" {
                return (200, [:], homeMeBody)
            }
            return (404, [:], Data())
        }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.loadedOnce)
        #expect(model.homeViewer.watchlistIds == [999])
        #expect(model.homeViewer.watchedIds == [136315])
        #expect(model.homeViewer.spotlightLines["136315"] == "Season 1 · Episode 5 next")
        #expect(model.homeViewer.slotHint.topSlot == .continueWatching)
        #expect(model.homeViewer.slotHint.trackedIds == [136315, 999])
        // One series in progress: the Continue ghost draws the card alone.
        #expect(model.homeViewer.slotHint.continueCount == 1)

        // A fresh HomeViewer on the same defaults knows tracked IDs BEFORE /home/me lands.
        let coldViewer = HomeViewer(defaults: h.defaults)
        #expect(coldViewer.slotHint.continueCount == 1)
        #expect(coldViewer.slotHint.trackedIds == [136315, 999])
    }

    /// The web's `data-home-sync`: whether the last answer had a sync note,
    /// so the next cold launch's ghost holds its place in the title row.
    @Test func theSlotHintRemembersASyncNote() async throws {
        let h = Harness()
        try await h.signIn()
        let synced = try Contract.data("app/home-me/member-synced.json")
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/home/me" ? (200, [:], synced) : (404, [:], Data())
        }
        let model = h.model()
        #expect(!HomeViewer(defaults: h.defaults).slotHint.hasSyncNote)

        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.slotHint.hasSyncNote)
        #expect(HomeViewer(defaults: h.defaults).slotHint.hasSyncNote)
    }

    @Test func aHintSavedBeforeTheSyncNoteHasNone() throws {
        let saved = Data(#"{"topSlot":"continueWatching","continueCount":2,"thisWeekCount":0,"hasBecauseYouWatched":false,"hasMoreGenre":false,"trackedIds":[]}"#.utf8)
        let hint = try JSONDecoder().decode(HomeSlotHint.self, from: saved)
        #expect(!hint.hasSyncNote)
    }

    /// Finish setting up's row and empty states hold their place on the next
    /// launch's first frame; a hint from a build before it (`getStarted`) reads as no
    /// slot rather than failing the whole hint.
    @Test func theSlotHintRemembersFinishSettingUp() async throws {
        let h = Harness()
        try await h.signIn()
        var member = try #require(JSONSerialization.jsonObject(with: Contract.data("app/home-me/member.json")) as? [String: Any])
        let welcome = try #require(JSONSerialization.jsonObject(with: Contract.data("app/welcome/new-member.json")) as? [String: Any])
        member["setup"] = welcome["setup"]
        let body = try JSONSerialization.data(withJSONObject: member)
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/home/me" ? (200, [:], body) : (404, [:], Data())
        }
        let model = h.model()

        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.answer?.setup?.next == .services)
        #expect(model.homeViewer.slotHint.hasSetup)
        #expect(HomeViewer(defaults: h.defaults).slotHint.hasSetup)
        #expect(model.homeViewer.slotHint.hasTopPersonal)
    }

    /// This week's heading is the server's alone: the hint keeps the last
    /// one an answer brought, for the next cold launch's ghost and a failed
    /// read's card, and an answer without one leaves it as it was.
    @Test func theSlotHintRemembersThisWeeksHeading() async throws {
        let h = Harness()
        try await h.signIn()
        let member = try Contract.data("app/home-me/member.json")
        var bare = try #require(JSONSerialization.jsonObject(with: member) as? [String: Any])
        let head = try #require(bare["thisWeekHead"] as? [String: String])
        bare["thisWeekHead"] = nil
        let headless = try JSONSerialization.data(withJSONObject: bare)
        let answer: (Data) async -> Void = { body in
            await h.server.answerAPI { request in
                request.url?.path() == "/api/app/home/me" ? (200, [:], body) : (404, [:], Data())
            }
        }
        let model = h.model()
        #expect(HomeViewer(defaults: h.defaults).slotHint.thisWeekHead == nil)

        await answer(member)
        await model.homeViewer.load(model: model, region: "GB")
        let expected = HomeMe.ThisWeekHead(subtitle: try #require(head["subtitle"]), title: try #require(head["title"]))
        #expect(model.homeViewer.slotHint.thisWeekHead == expected)
        #expect(HomeViewer(defaults: h.defaults).slotHint.thisWeekHead == expected)

        await answer(headless)
        await model.homeViewer.load(model: model, region: "GB", force: true)
        #expect(model.homeViewer.slotHint.thisWeekHead == expected)
        #expect(model.homeViewer.slotHint.thisWeekCount == 0)
    }

    @Test func aHintSavedBeforeThisWeeksHeadingHasNone() throws {
        let saved = Data(#"{"topSlot":"continueWatching","continueCount":2,"thisWeekCount":3,"hasBecauseYouWatched":false,"hasMoreGenre":false,"trackedIds":[1]}"#.utf8)
        let hint = try JSONDecoder().decode(HomeSlotHint.self, from: saved)
        #expect(hint.thisWeekHead == nil)
        #expect(hint.thisWeekCount == 3)
        #expect(hint.trackedIds == [1])
    }

    /// This week starts at three series: a hint saved when it could hold one
    /// or two reads as none, so no ghost waits for a row that never comes.
    @Test(arguments: 0...4)
    func aSavedWeekOfOneOrTwoIsNone(_ saved: Int) throws {
        let data = try JSONEncoder().encode(HomeSlotHint(thisWeekCount: saved, thisWeekHead: .init(subtitle: "s", title: "t")))
        let hint = try JSONDecoder().decode(HomeSlotHint.self, from: data)
        let drawn = saved < 3 ? 0 : saved
        #expect(hint.thisWeekCount == drawn)
        #expect(hint.hasTopPersonal == (drawn > 0))
        #expect(HomeMe.placeholder(for: hint).thisWeek.count == drawn)
    }

    @Test func aHintFromTheGetStartedBuildReadsAsNoSlot() throws {
        let saved = Data(#"{"topSlot":"getStarted","continueCount":2,"thisWeekCount":0,"hasBecauseYouWatched":false,"hasMoreGenre":false,"trackedIds":[]}"#.utf8)
        let hint = try JSONDecoder().decode(HomeSlotHint.self, from: saved)
        #expect(hint.topSlot == .none)
        #expect(!hint.hasSetup)
    }

    @Test func homeDrawsTheViewersPlannedSectionsAndSharedOnlyWhereTheirsFailed() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let shared = try #require(home.sections.first { $0.kind == .topPicks })
        let me = try Fixture.decode(HomeMe.self, "app/home-me/member.json") { object in
            var sections = object["sections"] as? [[String: Any]] ?? []
            // The viewer's plan emptied New this week (left out) and failed to
            // read Top Picks; its Pick one is its own.
            sections.removeAll { $0["kind"] as? String == "new-this-week" }
            for index in sections.indices where sections[index]["kind"] as? String == "top-picks" {
                sections[index]["failed"] = true
                sections[index]["items"] = [] as [Any]
            }
            for index in sections.indices where sections[index]["kind"] as? String == "pick-one" {
                var items = sections[index]["items"] as? [[String: Any]] ?? []
                items[0]["id"] = 4242
                sections[index]["items"] = items
            }
            object["sections"] = sections
        }

        let drawn = home.sections(for: me)

        #expect(drawn.map(\.kind) == [.spotlight, .topPicks, .pickOne, .bingeWall, .premieres])
        #expect(drawn.first { $0.kind == .topPicks } == shared)
        #expect(drawn.first { $0.kind == .pickOne }?.items.first?.id == 4242)
        // Signed out, or a plan that didn't decode: `/home`'s own.
        #expect(home.sections(for: nil) == home.sections)
        var unread = me
        unread.sections = nil
        #expect(home.sections(for: unread) == home.sections)
    }

    @Test func failedHomeMeLoadSetsPersonalFailedWithoutCachedData() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (500, [:], Data(#"{"error":"Failed"}"#.utf8)) }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.loadedOnce)
        #expect(model.homeViewer.personalFailed)
        #expect(model.homeViewer.homeMe == nil)
    }

    @Test func overlappingWritesToTwoSeriesTakeBackOnlyTheFailedOne() async throws {
        let h = Harness()
        try await h.signIn()
        let homeMeBody = sampleHomeMeJSON(hiddenIds: [136315], watchlistIds: [])
        // B's answer: the series is on the watchlist now.
        let answerB = try JSONSerialization.data(withJSONObject: {
            var object = try JSONSerialization.jsonObject(with: Contract.data("app/series-marks/mark-episodes.json")) as? [String: Any] ?? [:]
            var placement = object["placement"] as? [String: Any] ?? [:]
            var series = placement["series"] as? [String: Any] ?? [:]
            series["library"] = ["favourite": false, "finished": false, "stopped": false, "watching": false, "watchlist": true]
            placement["series"] = series
            object["placement"] = placement
            return object
        }())
        let gateA = ManualGate()
        let gateB = ManualGate()

        await h.server.onAPIPath { path in
            switch path {
            case "/api/app/series/100/marks": await gateA.wait()
            case "/api/app/series/200/marks": await gateB.wait()
            default: break
            }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me": return (200, [:], homeMeBody)
            case "/api/app/series/100/marks": return (500, [:], Data(#"{"error":"Fail"}"#.utf8))
            case "/api/app/series/200/marks": return (200, [:], answerB)
            default: return (404, [:], Data())
            }
        }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        let add = MarkPlan(commands: [.setInList(list: .watchlist, value: true)])

        // A (series 100) will fail, B (series 200) will save.
        let taskA = Task { await model.seriesStore.press(100, add) }
        await gateA.waitUntilEntered()
        #expect(model.homeViewer.watchlistIds.contains(100))

        let taskB = Task { await model.seriesStore.press(200, add) }
        await gateB.waitUntilEntered()
        #expect(model.homeViewer.watchlistIds == [100, 200])

        // B saves first, then A fails: A takes back series 100 only.
        await gateB.release()
        #expect(await taskB.value.outcome == .saved)
        await gateA.release()
        #expect(await taskA.value.outcome == .failed(savedSome: false))
        #expect(!model.homeViewer.watchlistIds.contains(100))
        #expect(model.homeViewer.watchlistIds.contains(200))
    }

    @Test func markNextFinishingLastEpisodeRemovesFromContinueWatchingOptimistically() async throws {
        let h = Harness()
        try await h.signIn()
        let homeMeBody = sampleHomeMeJSON(hiddenIds: [136315]) // 5 of 6 watched
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/series/136315/marks" {
                await gate.wait()
            }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me": return (200, [:], homeMeBody)
            case "/api/app/series/136315/marks": return (500, [:], Data())
            default: return (404, [:], Data())
            }
        }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        #expect(model.homeViewer.homeMe?.continueWatching?.items.count == 1)

        let task = Task { await model.seriesStore.press(136315, MarkPlan(commands: [.markNext])) }
        await gate.waitUntilEntered()
        // Out of Continue watching at once, and watched.
        #expect(model.homeViewer.homeMe?.continueWatching == nil)
        #expect(model.homeViewer.watchedIds.contains(136315))

        await gate.release()
        #expect(await task.value.outcome == .failed(savedSome: false))
        // Back in Continue watching once it failed.
        #expect(model.homeViewer.homeMe?.continueWatching?.items.count == 1)
        #expect(!model.homeViewer.watchedIds.contains(136315))
    }

    @Test func aWriteOnASeriesAPlannedRowDrawsReadsTheViewersSectionsAgain() async throws {
        let h = Harness()
        try await h.signIn()
        let planned = try Fixture.data("app/home-me/member.json") { object in
            var sections = object["sections"] as? [[String: Any]] ?? []
            for index in sections.indices where sections[index]["kind"] as? String == "top-picks" {
                var items = sections[index]["items"] as? [[String: Any]] ?? []
                items[0]["id"] = 136_315
                sections[index]["items"] = items
            }
            object["sections"] = sections
        }
        let reads = Mutex(0)
        let marked = try Contract.data("app/series-marks/mark-episodes.json")
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me":
                reads.withLock { $0 += 1 }
                return (200, [:], planned)
            case "/api/app/series/136315/marks": return (200, [:], marked)
            default: return (404, [:], Data())
            }
        }
        let model = h.model()
        model.homeViewer.writeReloadDelay = .zero
        await model.homeViewer.load(model: model, region: "GB")
        #expect(reads.withLock { $0 } == 1)

        // Watchlisted from Top Picks: the server leaves it out and refills the row.
        _ = await model.seriesStore.press(136_315, MarkPlan(commands: [.setInList(list: .watchlist, value: true)]))
        await model.homeViewer.writeReloadFinished()

        #expect(reads.withLock { $0 } == 2)
    }

    @Test func promptSuppressionFollowsLibraryHintTrackedAndAnsweredStateAcrossReloads() async throws {
        let suiteName = "es.tvseri.HomeViewerTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        // Unknown library before HomeMe loads: suppress prompt so it never pops in then collapses.
        let coldViewer = HomeViewer(defaults: defaults)
        #expect(!coldViewer.hasLibraryHint)
        #expect(!coldViewer.hasPromptLibrary)
        #expect(coldViewer.promptSuppressed(66788))

        let h = Harness()
        try await h.signIn()
        let homeMeBody = sampleHomeMeJSON(hiddenIds: [136315, 76331], watchlistIds: [76331], startedIds: [136315])
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me": return (200, [:], homeMeBody)
            default: return (404, [:], Data())
            }
        }
        let model = AppModel(services: h.services, defaults: defaults)
        await model.homeViewer.load(model: model, region: "GB")

        // Prompt library known: started series stay suppressed, while watchlist-only & untracked series show prompt.
        #expect(model.homeViewer.hasLibraryHint)
        #expect(model.homeViewer.hasPromptLibrary)
        #expect(model.homeViewer.isPromptDone(136315))
        #expect(model.homeViewer.promptSuppressed(136315))
        #expect(!model.homeViewer.isPromptDone(76331))
        #expect(!model.homeViewer.promptSuppressed(76331))
        #expect(!model.homeViewer.promptSuppressed(66788))

        // Answering or confirming askFirstTracking == false suppresses 66788 immediately & across relaunch.
        model.homeViewer.markPromptAnswered(66788)
        #expect(model.homeViewer.promptSuppressed(66788))

        let relaunched = HomeViewer(defaults: defaults)
        #expect(relaunched.hasLibraryHint)
        #expect(relaunched.hasPromptLibrary)
        #expect(relaunched.promptSuppressed(136315))
        #expect(relaunched.promptSuppressed(66788))
        #expect(!relaunched.promptSuppressed(76331))
        #expect(!relaunched.promptSuppressed(99999))
    }

    @Test func failedHomeMeAndLegacyPayloadKeepPromptLibraryUnknown() async throws {
        let suiteName = "es.tvseri.HomeViewerTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (503, [:], Data()) }

        let model = AppModel(services: h.services, defaults: defaults)
        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.loadedOnce)
        #expect(!model.homeViewer.hasPromptLibrary)
        #expect(model.homeViewer.promptSuppressed(66788))

        // Legacy server without startedIds also keeps hasPromptLibrary false.
        let legacyBody = sampleHomeMeJSON(hiddenIds: [136315], watchlistIds: [], startedIds: nil)
        await h.server.answerAPI { _ in (200, [:], legacyBody) }
        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.loadedOnce)
        #expect(!model.homeViewer.hasPromptLibrary)
        #expect(model.homeViewer.promptSuppressed(66788))
    }

    @Test func recordSeriesMePersistsSuppressionAndClearsStaleSuppression() async throws {
        let suiteName = "es.tvseri.HomeViewerTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let h = Harness()
        try await h.signIn()
        let homeMeBody = sampleHomeMeJSON(hiddenIds: [], watchlistIds: [], startedIds: [])
        await h.server.answerAPI { _ in (200, [:], homeMeBody) }

        let model = AppModel(services: h.services, defaults: defaults)
        await model.homeViewer.load(model: model, region: "GB")

        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/new.json"))
        me.askFirstTracking = false
        model.seriesStore.seed(66788, me: me)
        #expect(model.homeViewer.isPromptDone(66788))
        #expect(HomeViewer(defaults: defaults).promptSuppressed(66788))

        me.askFirstTracking = true
        model.seriesStore.receive(66788, me: me)
        #expect(!model.homeViewer.isPromptDone(66788))
        #expect(!HomeViewer(defaults: defaults).promptSuppressed(66788))
    }

    @Test func signOutDuringInFlightLoadNeverRepopulatesViewerOrSlotHint() async throws {
        let h = Harness()
        try await h.signIn()
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/home/me" {
                await gate.wait()
            }
        }
        let body = sampleHomeMeJSON(hiddenIds: [136315], watchlistIds: [76331], watchedIds: [136315])
        await h.server.answerAPI { _ in (200, [:], body) }

        let model = h.model()
        let task = Task {
            await model.homeViewer.load(model: model, region: "GB")
        }
        await gate.waitUntilEntered()
        await model.endSession()
        await gate.release()
        await task.value

        #expect(model.phase == .signedOut)
        #expect(model.homeViewer.homeMe == nil)
        #expect(model.homeViewer.watchedIds.isEmpty)
        #expect(model.homeViewer.hiddenIds.isEmpty)
    }

    @Test func warmLaunchHydratesCachedHomeMeSynchronouslyBeforeNetworkLoad() async throws {
        let h = Harness()
        try await h.signIn()
        let body = sampleHomeMeJSON(hiddenIds: [136315, 76331], watchlistIds: [76331], watchedIds: [136315])
        h.snapshots.write(Snapshot(body: body, etag: #""v1""#), for: Screen<HomeMe>.homeMe(region: Locale.current.region?.identifier ?? "US").key)

        let relaunchedModel = AppModel(services: h.services, defaults: h.defaults)
        #expect(relaunchedModel.homeViewer.homeMe != nil)
        #expect(relaunchedModel.homeViewer.watchedIds == [136315])
        #expect(relaunchedModel.homeViewer.watchlistIds == [76331])
        #expect(relaunchedModel.homeViewer.hiddenIds == [136315, 76331])
        #expect(!relaunchedModel.homeViewer.loadedOnce)
    }

    @Test func cancelledConcurrentCallerNeverDropsLiveHomeMeLoad() async throws {
        let h = Harness()
        try await h.signIn()
        let gate = ManualGate()
        let requestCount = Mutex(0)
        let body = sampleHomeMeJSON(hiddenIds: [136315, 76331], watchlistIds: [76331], watchedIds: [136315])

        await h.server.onAPIPath { path in
            if path == "/api/app/home/me" {
                requestCount.withLock { $0 += 1 }
                await gate.wait()
            }
        }
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/home/me" {
                return (200, [:], body)
            }
            return (404, [:], Data())
        }

        let model = h.model()
        let homeTask = Task {
            await model.homeViewer.load(model: model, region: "GB")
        }
        let splashTask = Task {
            await model.homeViewer.load(model: model, region: "GB")
        }

        await gate.waitUntilEntered()
        // Simulate splash deadline elapsing (timeout stops awaiting) without losing Home's load.
        splashTask.cancel()
        await splashTask.value

        await gate.release()
        await homeTask.value

        #expect(model.homeViewer.homeMe != nil)
        #expect(model.homeViewer.loadedOnce)
        #expect(!model.homeViewer.personalFailed)
        #expect(model.homeViewer.watchedIds == [136315])
        #expect(requestCount.withLock { $0 } == 1)
    }
}

private extension HomeViewer {
    /// Whether a signed-in series page opens without the Seen-before prompt
    /// before `/series/:id/me` lands, as `SeriesScreen` asks `PromptVisibility`.
    func promptSuppressed(_ seriesID: Int) -> Bool {
        PromptVisibility.initialHint(
            signedIn: true,
            hasAiredHint: true,
            cachedMe: nil,
            hasPromptLibrary: hasPromptLibrary,
            isPromptDone: isPromptDone(seriesID),
            visitorDismissed: false
        ) != .show
    }
}
