import Core
import Foundation
import Testing
@testable import tvseries

/// The Library's Paused lane (the web's `PausedLane`): Snooze or Stop
/// watching folds a row away and Undo brings it back; Stop all folds every
/// row; past the first three, the next one folds in as one leaves.
@MainActor
struct LibraryPausedLaneTests {
    private func items(_ ids: [Int]) throws -> [ProfileOverview.PausedItem] {
        try ids.map { id in
            let json = """
            {"backdropColor":"#1c2223","code":"S01E0\(id)","lastWatchedAt":null,"poster":"","seriesId":\(id),"slug":"s-\(id)","title":"Series \(id)"}
            """
            return try JSONDecoder().decode(ProfileOverview.PausedItem.self, from: Data(json.utf8))
        }
    }

    @Test func theFirstThreeShowUntilTheLaneUnfolds() throws {
        let rows = try items([1, 2, 3, 4, 5])
        let folded = ProfilePausedLane.shownIDs(items: rows, dismissed: [], setAside: { _ in false }, expanded: false)
        #expect(folded == [1, 2, 3])
        let unfolded = ProfilePausedLane.shownIDs(items: rows, dismissed: [], setAside: { _ in false }, expanded: true)
        #expect(unfolded == [1, 2, 3, 4, 5])
    }

    @Test func snoozeFoldsTheRowAwayAndTheNextFoldsIn() throws {
        let rows = try items([1, 2, 3, 4])
        // Snooze and Stop watching set the series aside in the store.
        let snoozed: Set<Int> = [2]
        let shown = ProfilePausedLane.shownIDs(items: rows, dismissed: [], setAside: { snoozed.contains($0) }, expanded: false)
        #expect(shown == [1, 3, 4])
    }

    @Test func undoBringsTheRowBackInItsPlace() throws {
        let rows = try items([1, 2, 3, 4])
        let before = ProfilePausedLane.shownIDs(items: rows, dismissed: [], setAside: { $0 == 1 }, expanded: false)
        #expect(before == [2, 3, 4])
        // Undo clears the store's snooze: the row is back, the fourth folds out.
        let after = ProfilePausedLane.shownIDs(items: rows, dismissed: [], setAside: { _ in false }, expanded: false)
        #expect(after == [1, 2, 3])
    }

    @Test func stopAllFoldsEveryRowAtOnce() throws {
        let rows = try items([1, 2, 3, 4])
        let shown = ProfilePausedLane.shownIDs(items: rows, dismissed: [1, 2, 3, 4], setAside: { _ in false }, expanded: true)
        #expect(shown.isEmpty)
    }
}
