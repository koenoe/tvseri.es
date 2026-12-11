import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The one Try again (ACTION-AUDIT KT5): a place that runs its retry
    /// itself (the hero's progress line) drives the same busy state.
    @MainActor
    struct TryAgainButtonTests {
        @Test(arguments: [TryAgainButton.Look.capsule(.sm), .word])
        func aPlacesPendingRetryReadsLoading(_ look: TryAgainButton.Look) async throws {
            AccessibilityTree.enable()
            for pending in [false, true] {
                let window = try SnapshotWindow.show(TryAgainButton(look, pending: pending) {}, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(3)
                let tryAgain = AccessibilityTree.element(labelled: "Try again", in: window)
                let loading = AccessibilityTree.element(labelled: "Loading…", in: window)
                #expect((tryAgain != nil) == !pending, "\(look) pending \(pending): Try again offered wrongly")
                #expect((loading != nil) == pending, "\(look) pending \(pending): Loading… shown wrongly")
            }
        }
    }
}
