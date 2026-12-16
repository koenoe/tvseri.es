import Core
import SwiftUI
import Testing
@testable import tvseries

@MainActor
struct SearchStateTests {
    private func makeState() -> SearchState {
        let suite = "SearchStateTests.\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suite)!
        defaults.removePersistentDomain(forName: suite)
        return SearchState(defaults: defaults)
    }

    @Test
    func clampsQueryTo100Characters() {
        let state = makeState()
        let model = DemoServices.model(.signedOut)
        let long = String(repeating: "a", count: 120)
        state.updateQuery(long, model: model)
        #expect(state.query.count == SearchSession.maxQueryLength)
    }

    @Test
    func recentDeduplicatesAndCapsAtFour() {
        let state = makeState()
        for id in 1...6 {
            state.recordOpened(id: id, title: "Show \(id)", poster: "", year: "2026", from: .home, priorDepth: 0)
        }
        #expect(state.recent.map(\.id) == [6, 5, 4, 3])

        state.recordOpened(id: 4, title: "Show 4", poster: "", year: "2026", from: .home, priorDepth: 0)
        #expect(state.recent.map(\.id) == [4, 6, 5, 3])
    }

    @Test
    func openingRecentWithEmptyQueryDoesNotReopenSearchOnBack() {
        let state = makeState()
        state.open(focus: true)
        state.recordOpened(id: 136315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 1)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 0)
        #expect(!state.isOpen)
    }

    @Test
    func backToPriorStackDepthReopensSearchWithKeyboardFocusedForTypedQuery() {
        let state = makeState()
        let model = DemoServices.model(.signedOut)
        state.open(focus: true)
        state.updateQuery("bear", model: model)
        state.recordOpened(id: 136315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 1, model: model)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 0, model: model)
        #expect(state.isOpen)
        #expect(state.shouldFocusOnOpen)
        #expect(state.query == "bear")
    }

    /// Open → result → Home reselected (or any tab selected) → the stack pops
    /// to root: Search stays hidden. `close()` is what `ShellView.selectTab`
    /// does for every tab selection, the current tab included.
    @Test
    func tabSelectionAfterOpeningAResultHidesSearchAndNothingRestoresIt() {
        let state = makeState()
        let model = DemoServices.model(.signedOut)
        state.open(focus: true)
        state.updateQuery("bear", model: model)
        state.recordOpened(id: 136315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
        state.handleStackChange(tab: .home, depth: 1, model: model)

        state.close()
        for tab in [AppTab.home, .discover, .library] {
            state.handleStackChange(tab: tab, depth: 0, model: model)
        }
        #expect(!state.isOpen)
        #expect(state.query.isEmpty)
    }
}
