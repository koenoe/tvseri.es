import Foundation
import Observation
import Testing
import UIKit
@testable import tvseries

extension SearchState {
    /// Search with recents of its own, none yet.
    static func fresh() throws -> SearchState {
        SearchState(defaults: try #require(UserDefaults(suiteName: "search-\(UUID().uuidString)")))
    }
}

/// Search over the live shell with the simulator's real keyboard.
@MainActor
enum SearchStage {
    /// The run's first keyboard stalls the main thread for about a second as
    /// it loads; one unmeasured open takes that, so the first measured case
    /// sees its keyboard rise like the rest.
    private static var keyboardWarmed = false

    static func warmKeyboard(_ search: SearchState, in window: UIWindow) async throws {
        guard !keyboardWarmed else { return }
        let watch = CloseWatch(search)
        try SimulatorKeyboard.allowFullHeight()
        search.open(focus: true)
        watch.arm()
        try await Task.sleep(for: .seconds(2.5))
        #expect(search.isOpen, "warm-up: Search closed itself while open:\n\(watch.stacks.joined(separator: "\n--\n"))")
        watch.stop()
        search.close()
        window.endEditing(true)
        try await Task.sleep(for: .seconds(1))
        keyboardWarmed = true
    }

    /// Whoever shuts Search while the test holds it open: the call stack
    /// of every write to `isOpen` after `arm()`, re-armed after each.
    nonisolated final class CloseWatch: @unchecked Sendable {
        private(set) var stacks: [String] = []
        private var watching = true
        private let search: SearchState

        @MainActor init(_ search: SearchState) { self.search = search }

        func stop() { watching = false }

        @MainActor func arm() {
            withObservationTracking { _ = search.isOpen } onChange: { [weak self] in
                guard let self, self.watching else { return }
                self.stacks.append(Thread.callStackSymbols.filter { $0.contains("tvseries") }.prefix(14).joined(separator: "\n"))
                Task { @MainActor in self.arm() }
            }
        }
    }
}
