import Core
import Foundation
import Testing

struct PromptVisibilityTests {
    private func sampleSeriesMe(askFirstTracking: Bool) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/new.json"))
        me.askFirstTracking = askFirstTracking
        return me
    }

    @Test func unairedSeriesStartsHiddenAndNeverShowsPromptOrGhost() throws {
        let signedOutHint = PromptVisibility.initialHint(
            signedIn: false,
            hasAiredHint: false,
            cachedMe: nil,
            hasPromptLibrary: false,
            isPromptDone: false,
            visitorDismissed: false
        )
        #expect(signedOutHint == .hide)
        #expect(
            PromptVisibility.presentation(
                signedIn: false,
                seriesLoading: true,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: signedOutHint,
                visitorDismissed: false
            ) == .hidden
        )

        let signedInHint = PromptVisibility.initialHint(
            signedIn: true,
            hasAiredHint: false,
            cachedMe: nil,
            hasPromptLibrary: true,
            isPromptDone: false,
            visitorDismissed: false
        )
        #expect(signedInHint == .hide)
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: true,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: signedInHint,
                visitorDismissed: false
            ) == .hidden
        )
    }

    @Test func signedOutFollowsVisitorDismissal() {
        let shownHint = PromptVisibility.initialHint(
            signedIn: false,
            hasAiredHint: true,
            cachedMe: nil,
            hasPromptLibrary: false,
            isPromptDone: false,
            visitorDismissed: false
        )
        #expect(shownHint == .show)
        #expect(
            PromptVisibility.presentation(
                signedIn: false,
                seriesLoading: true,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: shownHint,
                visitorDismissed: false
            ) == .ghost
        )
        #expect(
            PromptVisibility.presentation(
                signedIn: false,
                seriesLoading: false,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: shownHint,
                visitorDismissed: false
            ) == .card
        )

        let dismissedHint = PromptVisibility.initialHint(
            signedIn: false,
            hasAiredHint: true,
            cachedMe: nil,
            hasPromptLibrary: false,
            isPromptDone: false,
            visitorDismissed: true
        )
        #expect(dismissedHint == .hide)
        #expect(
            PromptVisibility.presentation(
                signedIn: false,
                seriesLoading: true,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: dismissedHint,
                visitorDismissed: true
            ) == .hidden
        )
    }

    @Test func signedInUnknownLibraryLocksHiddenEvenAfterMeArrives() throws {
        let hint = PromptVisibility.initialHint(
            signedIn: true,
            hasAiredHint: true,
            cachedMe: nil,
            hasPromptLibrary: false,
            isPromptDone: false,
            visitorDismissed: false
        )
        #expect(hint == .unknown)
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: true,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: hint,
                visitorDismissed: false
            ) == .hidden
        )
        let loadedMe = try sampleSeriesMe(askFirstTracking: true)
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: false,
                hasPrompt: true,
                me: loadedMe,
                meFailed: false,
                hint: hint,
                visitorDismissed: false
            ) == .hidden
        )
    }

    @Test func signedInKnownLibraryUsesGhostWhileLoadingAndIgnoresVisitorDismissal() throws {
        let doneHint = PromptVisibility.initialHint(
            signedIn: true,
            hasAiredHint: true,
            cachedMe: nil,
            hasPromptLibrary: true,
            isPromptDone: true,
            visitorDismissed: false
        )
        #expect(doneHint == .hide)

        let showHint = PromptVisibility.initialHint(
            signedIn: true,
            hasAiredHint: true,
            cachedMe: nil,
            hasPromptLibrary: true,
            isPromptDone: false,
            visitorDismissed: true
        )
        #expect(showHint == .show)

        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: true,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: showHint,
                visitorDismissed: true
            ) == .ghost
        )
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: false,
                hasPrompt: true,
                me: nil,
                meFailed: false,
                hint: showHint,
                visitorDismissed: true
            ) == .ghost
        )
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: false,
                hasPrompt: true,
                me: nil,
                meFailed: true,
                hint: showHint,
                visitorDismissed: true
            ) == .hidden
        )

        let askMe = try sampleSeriesMe(askFirstTracking: true)
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: false,
                hasPrompt: true,
                me: askMe,
                meFailed: false,
                hint: showHint,
                visitorDismissed: true
            ) == .card
        )

        let skipMe = try sampleSeriesMe(askFirstTracking: false)
        #expect(
            PromptVisibility.presentation(
                signedIn: true,
                seriesLoading: false,
                hasPrompt: true,
                me: skipMe,
                meFailed: false,
                hint: showHint,
                visitorDismissed: false
            ) == .hidden
        )
    }

    @Test func inferredHasAiredHandlesTileThisWeekAndSearch() throws {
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

        let thisWeekFutureJSON = Data("""
        {
          "airDate": "2099-01-01",
          "backdrop": "",
          "color": "",
          "episode": 1,
          "facts": [],
          "isFinale": false,
          "kind": "premiere",
          "label": "S01E01",
          "logo": "",
          "meta": [],
          "onWatchlist": false,
          "poster": "",
          "season": 1,
          "seriesId": 3,
          "title": "Premiere",
          "waiting": false
        }
        """.utf8)
        let thisWeekItem = try JSONDecoder().decode(HomeMe.ThisWeekItem.self, from: thisWeekFutureJSON)
        #expect(!thisWeekItem.inferredHasAired(now: now))

        let searchFuture = SearchResults.SeriesResult(id: 4, poster: "", title: "Future", year: "2099")
        #expect(!searchFuture.inferredHasAired(now: now))
        let searchExplicitFalse = SearchResults.SeriesResult(id: 5, poster: "", title: "Unaired", year: "2025", hasAired: false)
        #expect(!searchExplicitFalse.inferredHasAired(now: now))
        let searchAired = SearchResults.SeriesResult(id: 6, poster: "", title: "Aired", year: "2024", hasAired: true)
        #expect(searchAired.inferredHasAired(now: now))
    }
}
