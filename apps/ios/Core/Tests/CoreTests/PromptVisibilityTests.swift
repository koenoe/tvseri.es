@testable import Core
import Foundation
import Testing

struct PromptVisibilityTests {
    struct Entry: Sendable {
        let name: String
        var signedIn = true
        var aired = true
        /// The kept `/me`'s own answer; nil without one.
        var asks: Bool?
        var library = true
        var done = false
        var dismissed = false
        let hint: PromptHint
    }

    @Test(arguments: [
        Entry(name: "unaired, signed out", signedIn: false, aired: false, library: false, hint: .hide),
        Entry(name: "unaired, signed in", aired: false, hint: .hide),
        Entry(name: "a visitor", signedIn: false, library: false, hint: .show),
        Entry(name: "a visitor who dismissed it", signedIn: false, library: false, dismissed: true, hint: .hide),
        Entry(name: "a library not known yet", library: false, hint: .unknown),
        Entry(name: "answered before", done: true, hint: .hide),
        Entry(name: "a member ignores a visitor's dismissal", dismissed: true, hint: .show),
        Entry(name: "the kept answer asks", asks: true, library: false, hint: .show),
        Entry(name: "the kept answer doesn't ask", asks: false, hint: .hide),
    ])
    func theHintOnEntry(_ entry: Entry) throws {
        let cached = try entry.asks.map { asks in
            try Fixture.decode(SeriesMe.self, "app/series-me/new.json") { $0["askFirstTracking"] = asks }
        }

        #expect(PromptVisibility.initialHint(
            signedIn: entry.signedIn,
            hasAiredHint: entry.aired,
            cachedMe: cached,
            hasPromptLibrary: entry.library,
            isPromptDone: entry.done,
            visitorDismissed: entry.dismissed
        ) == entry.hint, "\(entry.name)")
    }

    /// 3b9a506cf: every combination of what the slot knows.
    @Test func everyStateShowsTheCardTheGhostOrNothing() throws {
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

    @Test func inferredHasAiredHandlesTileAndSearch() throws {
        let now = Date(timeIntervalSince1970: 1_781_049_600) // 2026-06-10T00:00:00Z
        let futureTileJSON = Data("""
        {
          "airDate": "2099-01-01",
          "backdrop": "",
          "color": "",
          "facts": [],
          "id": 1,
          "label": "",
          "line": "",
          "logo": "",
          "meta": [],
          "poster": "",
          "title": "Future"
        }
        """.utf8)
        let futureTile = try JSONDecoder().decode(Home.Tile.self, from: futureTileJSON)
        #expect(!futureTile.inferredHasAired(now: now))

        let explicitFalseJSON = Data("""
        {
          "airDate": "",
          "backdrop": "",
          "color": "",
          "facts": [],
          "hasAired": false,
          "id": 2,
          "label": "",
          "line": "",
          "logo": "",
          "meta": [],
          "poster": "",
          "title": "Unreleased"
        }
        """.utf8)
        let explicitTile = try JSONDecoder().decode(Home.Tile.self, from: explicitFalseJSON)
        #expect(!explicitTile.inferredHasAired(now: now))

        let searchFuture = SearchResults.SeriesResult(id: 4, poster: "", title: "Future", year: "2099")
        #expect(!searchFuture.inferredHasAired(now: now))
        let searchExplicitFalse = SearchResults.SeriesResult(hasAired: false, id: 5, poster: "", title: "Unaired", year: "2025")
        #expect(!searchExplicitFalse.inferredHasAired(now: now))
        let searchAired = SearchResults.SeriesResult(hasAired: true, id: 6, poster: "", title: "Aired", year: "2024")
        #expect(searchAired.inferredHasAired(now: now))
    }
}
