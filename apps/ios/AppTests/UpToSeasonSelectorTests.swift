import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The dot before a season's name says how far it's watched: VoiceOver
    /// hears the same.
    @MainActor
    struct UpToSeasonSelectorTests {
        @Test func aSeasonSaysWhatItsDotShows() async throws {
            let seasons = try JSONDecoder().decode([SeriesHistory.SeasonGroup].self, from: Data("""
            [
              {"airedCount": 8, "episodes": [], "name": "", "seasonNumber": 1, "skippedCount": 1, "watchedCount": 7},
              {"airedCount": 8, "episodes": [], "name": "", "seasonNumber": 2, "skippedCount": 0, "watchedCount": 3},
              {"airedCount": 8, "episodes": [], "name": "", "seasonNumber": 3, "skippedCount": 0, "watchedCount": 0}
            ]
            """.utf8))
            AccessibilityTree.enable()
            let selector = UpToSeasonSelector(seasons: seasons, activeNumber: 2) { _ in }
            let window = try SnapshotWindow.show(selector, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Season 3", in: window) != nil }, limit: 120)

            let spoken = ["Season 1", "Season 2", "Season 3"].map { name in
                AccessibilityTree.element(labelled: name, in: window)?.accessibilityValue ?? ""
            }
            #expect(spoken == ["Watched", "Partly watched", ""])
        }
    }
}
