import Core
import SwiftUI
import Testing
@testable import tvseries

@MainActor
struct SearchStateTests {
    @Test
    func clampsQueryTo100Characters() throws {
        let state = try SearchState.fresh()
        let model = DemoServices.model(.signedOut)
        let long = String(repeating: "a", count: 120)
        state.session.updateQuery(long, model: model)
        #expect(state.session.query.count == SearchSession.maxQueryLength)
    }

    @Test
    func recentDeduplicatesAndCapsAtFour() throws {
        let state = try SearchState.fresh()
        for id in 1...6 {
            state.recordOpened(id: id, title: "Show \(id)", poster: "", year: "2026", from: .home, priorDepth: 0)
        }
        #expect(state.session.recent.map(\.id) == [6, 5, 4, 3])

        state.recordOpened(id: 4, title: "Show 4", poster: "", year: "2026", from: .home, priorDepth: 0)
        #expect(state.session.recent.map(\.id) == [4, 6, 5, 3])
    }

    @Test
    func openingRecentWithEmptyQueryDoesNotReopenSearchOnBack() throws {
        let state = try SearchState.fresh()
        let model = DemoServices.model(.signedOut)
        state.open(focus: true)
        state.recordOpened(id: 136315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 1, model: model)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 0, model: model)
        #expect(!state.isOpen)
    }

    @Test
    func backToPriorStackDepthReopensSearchWithKeyboardFocusedForTypedQuery() throws {
        let state = try SearchState.fresh()
        let model = DemoServices.model(.signedOut)
        state.open(focus: true)
        state.session.updateQuery("bear", model: model)
        state.recordOpened(id: 136315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 1, model: model)
        #expect(!state.isOpen)

        state.handleStackChange(tab: .home, depth: 0, model: model)
        #expect(state.isOpen)
        #expect(state.shouldFocusOnOpen)
        #expect(state.session.query == "bear")
    }

    /// Open → result → Home reselected (or any tab selected) → the stack pops
    /// to root: Search stays hidden. `close()` is what `ShellView.selectTab`
    /// does for every tab selection, the current tab included.
    @Test
    func tabSelectionAfterOpeningAResultHidesSearchAndNothingRestoresIt() throws {
        let state = try SearchState.fresh()
        let model = DemoServices.model(.signedOut)
        state.open(focus: true)
        state.session.updateQuery("bear", model: model)
        state.recordOpened(id: 136315, title: "The Bear", poster: "", year: "2022", from: .home, priorDepth: 0)
        state.handleStackChange(tab: .home, depth: 1, model: model)

        state.close()
        for tab in [AppTab.home, .discover, .library] {
            state.handleStackChange(tab: tab, depth: 0, model: model)
        }
        #expect(!state.isOpen)
        #expect(state.session.query.isEmpty)
    }
}
