import Core
import Foundation
import Synchronization
import Testing

@MainActor
struct HomeViewerTests {
    private func sampleHomeMeJSON(
        hiddenIds: [Int],
        watchlistIds: [Int] = [],
        watchedIds: [Int] = [],
        startedIds: [Int]? = [],
        versusLine: String? = "Pick your vibe"
    ) -> Data {
        let hidden = hiddenIds.map(String.init).joined(separator: ",")
        let watchlist = watchlistIds.map(String.init).joined(separator: ",")
        let watched = watchedIds.map(String.init).joined(separator: ",")
        let startedField = startedIds.map { ids in
            let joined = ids.map(String.init).joined(separator: ",")
            return #""startedIds": [\#(joined)],"#
        } ?? ""
        let versus = versusLine.map { #""\#($0)""# } ?? "null"
        return Data("""
        {
          "continueWatching": {
            "count": 1,
            "items": [
              {
                "airedCount": 5,
                "backdrop": "https://img.example/bear.jpg",
                "backdropColor": "#223344",
                "code": "S01E05",
                "episode": 5,
                "episodeTitle": "Sheridan",
                "lastWatchedAt": 1700000000000,
                "logo": "",
                "logoRatio": null,
                "nextAirDate": "",
                "poster": "",
                "runtime": 30,
                "season": 1,
                "seriesId": 136315,
                "slug": "the-bear",
                "still": "",
                "title": "The Bear",
                "totalCount": 6,
                "watchedCount": 5
              }
            ]
          },
          "day": "2026-06-10",
          "hiddenIds": [\(hidden)],
          "spotlightLines": { "136315": "Season 1 · Episode 5 next" },
          \(startedField)
          "thisWeek": [],
          "versusLine": \(versus),
          "watchedIds": [\(watched)],
          "watchlistIds": [\(watchlist)]
        }
        """.utf8)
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

        // A fresh HomeViewer on the same defaults knows tracked IDs BEFORE /home/me lands.
        let coldViewer = HomeViewer(defaults: h.defaults)
        #expect(coldViewer.isTrackedHint(136315))
        #expect(!coldViewer.isTrackedHint(42))
    }

    @Test func adaptedFiltersHiddenDiscoveryItemsAndAllowsEmptySection() async throws {
        let h = Harness()
        try await h.signIn()
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        guard let topPicks = home.sections.first(where: { $0.kind == .topPicks }),
              let first = topPicks.items.first else {
            Issue.record("Home fixture must include topPicks")
            return
        }

        // Hide just the first item via watchedIds -> it is filtered out of topPicks.
        let partialBody = sampleHomeMeJSON(hiddenIds: [first.id], watchedIds: [first.id])
        await h.server.answerAPI { _ in (200, [:], partialBody) }
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")

        let partial = model.homeViewer.adapted(topPicks, signedIn: true, me: model.homeViewer.homeMe)
        #expect(!partial.items.contains(where: { $0.id == first.id }))
        #expect(partial.items.count == topPicks.items.count - 1)

        // Hide EVERY item -> section returns empty items so Home hides the emptied section cleanly.
        let allHiddenBody = sampleHomeMeJSON(hiddenIds: topPicks.items.map(\.id), watchedIds: topPicks.items.map(\.id))
        await h.server.answerAPI { _ in (200, [:], allHiddenBody) }
        await model.homeViewer.load(model: model, region: "GB")

        let emptied = model.homeViewer.adapted(topPicks, signedIn: true, me: model.homeViewer.homeMe)
        #expect(emptied.items.isEmpty)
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

    @Test func overlappingMutationsRollBackIndependentlyWithoutClobbering() async throws {
        let h = Harness()
        try await h.signIn()
        let homeMeBody = sampleHomeMeJSON(hiddenIds: [136315], watchlistIds: [])
        // B's answer: the series is on the watchlist now.
        var seriesMe = try #require(JSONSerialization.jsonObject(with: Contract.data("app/series-me/partway.json")) as? [String: Any])
        seriesMe["lists"] = ["favourite": true, "watchlist": true]
        let seriesMeBody = try JSONSerialization.data(withJSONObject: seriesMe)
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
            case "/api/app/series/200/marks": return (200, [:], seriesMeBody)
            default: return (404, [:], Data())
            }
        }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        // The server's answer once B has landed, for the reload B's commit schedules.
        let afterB = sampleHomeMeJSON(hiddenIds: [136315, 200], watchlistIds: [200])
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me": return (200, [:], afterB)
            case "/api/app/series/100/marks": return (500, [:], Data(#"{"error":"Fail"}"#.utf8))
            case "/api/app/series/200/marks": return (200, [:], seriesMeBody)
            default: return (404, [:], Data())
            }
        }

        // Start mutation A (series 100 -> will fail) then mutation B (series 200 -> will succeed).
        let taskA = Task {
            try await model.applyMutation(100, region: "GB", command: .setInList(list: .watchlist, value: true))
        }
        await gateA.waitUntilEntered()
        #expect(model.homeViewer.watchlistIds.contains(100))

        let taskB = Task {
            try await model.applyMutation(200, region: "GB", command: .setInList(list: .watchlist, value: true))
        }
        await gateB.waitUntilEntered()
        #expect(model.homeViewer.watchlistIds == [100, 200])

        // Commit B first, then fail A: A's own snapshot reverts cleanly without hanging.
        await gateB.release()
        _ = try await taskB.value
        await gateA.release()
        await #expect(throws: LoadError.self) {
            _ = try await taskA.value
        }
        #expect(!model.homeViewer.watchlistIds.contains(100))
        // A's revert puts back series 100 only: B, committed after A's snapshot, stays.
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

        let task = Task {
            try await model.applyMutation(136315, region: "GB", command: .markNext)
        }
        await gate.waitUntilEntered()
        // Optimistically removed from Continue Watching and added to watchedIds.
        #expect(model.homeViewer.homeMe?.continueWatching == nil)
        #expect(model.homeViewer.watchedIds.contains(136315))

        await gate.release()
        await #expect(throws: LoadError.self) {
            _ = try await task.value
        }
        // Reverted back to Continue Watching on failure.
        #expect(model.homeViewer.homeMe?.continueWatching?.items.count == 1)
    }

    @Test func adaptedPickOneUsesBackfilledHomeMePickOneAndFiltersLiveProgress() async throws {
        let h = Harness()
        try await h.signIn()
        let personalTilesJSON = (1...7).map { id in
            """
            {"airDate":"","backdrop":"","color":"","facts":["2024","1 season","Drama"],"id":\(500 + id),"label":"","line":"Ended: 1 season","logo":"","poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/p\(id).jpg","title":"Pick \(id)"}
            """
        }.joined(separator: ",")
        let homeMeBody = Data("""
        {
          "becauseYouWatched": null,
          "connectedBy": null,
          "continueWatching": null,
          "day": "2026-12-08",
          "getStarted": null,
          "hiddenIds": [136315],
          "ifYouLiked": null,
          "inProgressIds": [],
          "moreGenre": null,
          "pickOne": [\(personalTilesJSON)],
          "spotlightLines": {},
          "thisWeek": [],
          "versusLine": null,
          "watchedIds": [136315],
          "watchlistIds": []
        }
        """.utf8)
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me": return (200, [:], homeMeBody)
            default: return (404, [:], Data())
            }
        }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")

        let sectionJSON = Data("""
        {
          "failed": false,
          "items": [
            {"airDate":"","backdrop":"","color":"","facts":[],"id":136315,"label":"","line":"","logo":"","poster":"","title":"Severance"}
          ],
          "kind": "pick-one",
          "subtitle": "",
          "title": "Can’t decide? Let us pick"
        }
        """.utf8)
        let section = try JSONDecoder().decode(Home.Section.self, from: sectionJSON)
        let adapted = model.homeViewer.adapted(section, signedIn: true, me: model.homeViewer.homeMe)
        #expect(adapted.items.map(\.id) == Array(501...507))

        // Live progress mutation removes only the newly watched series without depleting the rest.
        model.homeViewer.handleMutation(
            AppModel.SeriesMutation(
                id: UUID(),
                seriesID: 503,
                command: .markScope(seasonNumber: nil, when: .now),
                stage: .optimistic
            ),
            model: model
        )
        let afterWatch = model.homeViewer.adapted(section, signedIn: true, me: model.homeViewer.homeMe)
        #expect(afterWatch.items.map(\.id) == [501, 502, 504, 505, 506, 507])
    }

    @Test func promptSuppressionFollowsLibraryHintTrackedAndAnsweredStateAcrossReloads() async throws {
        let suiteName = "es.tvseri.HomeViewerTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        // Unknown library before HomeMe loads: suppress prompt so it never pops in then collapses.
        let coldViewer = HomeViewer(defaults: defaults)
        #expect(!coldViewer.hasLibraryHint)
        #expect(!coldViewer.hasPromptLibrary)
        #expect(coldViewer.isPromptSuppressed(66788))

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
        #expect(model.homeViewer.isPromptSuppressed(136315))
        #expect(!model.homeViewer.isPromptDone(76331))
        #expect(!model.homeViewer.isPromptSuppressed(76331))
        #expect(!model.homeViewer.isPromptSuppressed(66788))

        // Answering or confirming askFirstTracking == false suppresses 66788 immediately & across relaunch.
        model.homeViewer.markPromptAnswered(66788)
        #expect(model.homeViewer.isPromptSuppressed(66788))

        let relaunched = HomeViewer(defaults: defaults)
        #expect(relaunched.hasLibraryHint)
        #expect(relaunched.hasPromptLibrary)
        #expect(relaunched.isPromptSuppressed(136315))
        #expect(relaunched.isPromptSuppressed(66788))
        #expect(!relaunched.isPromptSuppressed(76331))
        #expect(!relaunched.isPromptSuppressed(99999))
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
        #expect(model.homeViewer.isPromptSuppressed(66788))

        // Legacy server without startedIds also keeps hasPromptLibrary false.
        let legacyBody = sampleHomeMeJSON(hiddenIds: [136315], watchlistIds: [], startedIds: nil)
        await h.server.answerAPI { _ in (200, [:], legacyBody) }
        await model.homeViewer.load(model: model, region: "GB")

        #expect(model.homeViewer.loadedOnce)
        #expect(!model.homeViewer.hasPromptLibrary)
        #expect(model.homeViewer.isPromptSuppressed(66788))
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
        model.recordSeriesMe(me, for: 66788)
        #expect(model.homeViewer.isPromptDone(66788))
        #expect(HomeViewer(defaults: defaults).isPromptSuppressed(66788))

        me.askFirstTracking = true
        model.recordSeriesMe(me, for: 66788)
        #expect(!model.homeViewer.isPromptDone(66788))
        #expect(!HomeViewer(defaults: defaults).isPromptSuppressed(66788))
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
