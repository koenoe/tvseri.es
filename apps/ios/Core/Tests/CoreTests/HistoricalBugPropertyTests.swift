import Core
import Foundation
import Testing

/// Property tests turning historical Core bugs into permanent regression invariants.
@MainActor
struct HistoricalBugPropertyTests {
    // MARK: - 5e71f58cb: Fractional runtimes & unknown Home sections

    @Test(arguments: [0.0, 0.5, 42.5, 66.2, 120.75])
    func fractionalBingeRuntimesAndUnknownSectionsNeverFailHomeDecode(runtime: Double) throws {
        var json = try #require(
            try JSONSerialization.jsonObject(with: Contract.data("app/home/feature-binge.json")) as? [String: Any]
        )
        var sections = try #require(json["sections"] as? [[String: Any]])
        var replaced = false
        for index in sections.indices {
            if sections[index]["kind"] as? String == "feature",
               var feature = sections[index]["feature"] as? [String: Any],
               var binge = feature["binge"] as? [String: Any],
               var choices = binge["choices"] as? [[String: Any]],
               !choices.isEmpty {
                choices[0]["runtime"] = runtime
                binge["choices"] = choices
                feature["binge"] = binge
                sections[index]["feature"] = feature
                replaced = true
            }
        }
        #expect(replaced)
        sections.append(["kind": "future-widget-\(Int(runtime * 10))", "items": []])
        sections.append(["kind": "mystery-carousel", "title": "Future"])
        json["sections"] = sections

        let encoded = try JSONSerialization.data(withJSONObject: json)
        let decoded = try JSONDecoder().decode(Home.self, from: encoded)
        let binge = try #require(decoded.sections.first { $0.kind == .feature }?.feature?.binge)
        #expect(abs((binge.choices.first?.runtime ?? -1) - runtime) < 0.001)
        #expect(!decoded.sections.contains { $0.kind == .unknown })
    }

    // MARK: - 3b9a506cf: PromptVisibility exhaustive 324-case state matrix

    @Test func promptVisibilityExhaustiveMatrixHoldsEveryInvariant() throws {
        let baseMe = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/new.json"))
        let askStates: [Bool?] = [nil, false, true]
        let hints: [PromptHint] = [.show, .hide, .unknown]

        for signedIn in [false, true] {
            for seriesLoading in [false, true] {
                for hasPrompt in [false, true] {
                    for askFirstTracking in askStates {
                        for meFailed in [false, true] {
                            for hint in hints {
                                for visitorDismissed in [false, true] {
                                    let me: SeriesMe? = askFirstTracking.map { ask in
                                        var copy = baseMe
                                        copy.askFirstTracking = ask
                                        return copy
                                    }
                                    let outcome = PromptVisibility.presentation(
                                        signedIn: signedIn,
                                        seriesLoading: seriesLoading,
                                        hasPrompt: hasPrompt,
                                        me: me,
                                        meFailed: meFailed,
                                        hint: hint,
                                        visitorDismissed: visitorDismissed
                                    )

                                    if !hasPrompt {
                                        #expect(outcome == .hidden)
                                    } else if !signedIn {
                                        if visitorDismissed {
                                            #expect(outcome == .hidden)
                                        } else if seriesLoading {
                                            #expect(outcome == (hint == .show ? .ghost : .hidden))
                                        } else {
                                            #expect(outcome == .card)
                                        }
                                    } else if let me {
                                        if !me.askFirstTracking || hint == .unknown {
                                            #expect(outcome == .hidden)
                                        } else if seriesLoading {
                                            #expect(outcome == (hint == .show ? .ghost : .hidden))
                                        } else {
                                            #expect(outcome == .card)
                                        }
                                    } else {
                                        // Signed-in awaiting /me: never show the interactive card prematurely.
                                        #expect(outcome != .card)
                                        if meFailed {
                                            #expect(outcome == .hidden)
                                        } else {
                                            #expect(outcome == (hint == .show ? .ghost : .hidden))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // MARK: - 577b8481c: ScreenLoader session cancellation & late-write protection

    @Test func screenLoaderCancellationNeverWritesStaleSnapshotAcrossRepeatedSessions() async throws {
        struct Payload: Decodable, Sendable, Equatable { let value: Int }
        let screen = Screen<Payload>(key: "prop-screen", path: "/api/app/prop-screen")

        for generation in 1...4 {
            let h = Harness()
            try await h.signIn()
            let gate = ManualGate()
            await h.server.onAPIRequest { await gate.wait() }
            await h.server.answerAPI { _ in
                (200, ["ETag": #""v\#(generation)""#], Data(#"{"value":\#(generation)}"#.utf8))
            }
            let dir = FileManager.default.temporaryDirectory.appending(path: "loader-prop-\(UUID().uuidString)")
            let store = FileSnapshotStore(directory: dir)
            let loader = ScreenLoader(client: h.client, store: store)

            let cancelledTask = Task { try await loader.load(screen) }
            await gate.waitUntilEntered()
            loader.endSession()
            await gate.release()

            let cancelledOutcome = await cancelledTask.result
            #expect(throws: LoadError.api(.transport(.cancelled))) {
                _ = try cancelledOutcome.get()
            }
            #expect(loader.stored(screen) == nil)
        }
    }

    // MARK: - 577b8481c / 47de2fd51: SearchSession auth scope & stale-response protection

    @Test func searchSessionAuthTransitionsIsolateMembersAndRecentsAcrossSequences() async throws {
        let h = Harness()
        let resultsBody = try Contract.data("app/search/results.json")
        let meBody = Data(#"{"members":[{"id":"u1","username":"koen"}],"watchedIds":[136315]}"#.utf8)
        let firstGate = ManualGate()

        let gateFirst = GateOnce()

        await h.server.onAPIRequest {
            await gateFirst.waitIfFirst(using: firstGate)
        }
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/search/me": (200, [:], meBody)
            case "/api/app/search": (200, [:], resultsBody)
            default: (404, [:], Data())
            }
        }

        let model = h.model()
        let session = SearchSession(defaults: h.defaults, debounce: .zero, ghostDelay: .seconds(5), staleDelay: .seconds(5))

        // Out-of-order response guard: launch slow query then supersede with faster query.
        session.updateQuery("slow", model: model)
        await firstGate.waitUntilEntered()
        session.updateQuery("fast", model: model)
        try await Task.sleep(for: .milliseconds(30))
        await firstGate.release()
        await session.settle()
        #expect(session.query == "fast")
        #expect(session.results != nil)

        // Signed-out to signed-in to signed-out scope isolation.
        session.syncAuthScope(signedIn: false)
        session.recordRecent(id: 101, title: "Public Show", poster: "", year: "2024")
        let signedInHarness = Harness()
        try await signedInHarness.signIn()
        await signedInHarness.server.answerAPI { request in
            request.url?.path() == "/api/app/search/me" ? (200, [:], meBody) : (404, [:], Data())
        }
        let signedInModel = signedInHarness.model()
        session.syncAuthScope(signedIn: true)
        #expect(session.recent.isEmpty)
        session.updateQuery("@koen", model: signedInModel)
        await session.settle()
        #expect(session.members.map(\.username) == ["koen"])

        session.syncAuthScope(signedIn: false)
        #expect(session.members.isEmpty)
        #expect(session.recent.map(\.id) == [101])
    }

    // MARK: - 577b8481c: HomeViewer optimistic mutation rollback

    @Test func homeViewerRollbackRestoresExactStateAcrossFailureSequences() async throws {
        let h = Harness()
        try await h.signIn()
        let homeMeData = try Contract.data("app/home-me/member.json")
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/home/me" {
                return (200, [:], homeMeData)
            }
            return (500, [:], Data())
        }

        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        let initialWatchlist = model.homeViewer.watchlistIds
        let initialWatched = model.homeViewer.watchedIds
        let initialHidden = model.homeViewer.hiddenIds
        let initialStarted = model.homeViewer.startedIds

        let probeIDs = [136_315, 95_396, 202_555]
        for id in probeIDs {
            var errored = false
            let outcome = model.pressList(.watchlist, seriesID: id) {
                errored = true
            }
            // A started series is refused before any write: nothing to roll back.
            if outcome == .started {
                for _ in 0..<40 where !errored {
                    try await Task.sleep(for: .milliseconds(25))
                }
                #expect(errored)
            }
            #expect(model.homeViewer.watchlistIds == initialWatchlist)
            #expect(model.homeViewer.watchedIds == initialWatched)
            #expect(model.homeViewer.hiddenIds == initialHidden)
            #expect(model.homeViewer.startedIds == initialStarted)
        }
    }

    // MARK: - 5af126815: RelativeDate.memberSince never emits "Joined..."

    @Test(arguments: [
        "2005-03-14T12:00:00Z",
        "2024-11-01T00:00:00Z",
        "2025-12-31T23:59:59.999Z",
        "2026-12-08T10:15:30Z",
    ])
    func memberSinceDatesNeverEmitJoinedPrefix(createdAt: String) throws {
        let now = try Date("2026-12-08T18:00:00Z", strategy: .iso8601)
        let since = try #require(RelativeDate.memberSince(from: createdAt, now: now))
        #expect(!since.isEmpty)
        #expect(!since.localizedStandardContains("joined"))
    }
}

private actor GateOnce {
    private var used = false

    func waitIfFirst(using gate: ManualGate) async {
        guard !used else { return }
        used = true
        await gate.wait()
    }
}
