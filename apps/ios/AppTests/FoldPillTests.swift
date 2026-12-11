import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The one unfold-in-place pill (ACTION-AUDIT KT6): the place's words
    /// folded, "Show fewer" open, one press each way.
    @MainActor
    struct FoldPillTests {
        @Test func aToggleReadsItsWordsThenShowFewer() async throws {
            AccessibilityTree.enable()
            let host = FoldPillHost()
            let window = try SnapshotWindow.show(host, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Show all 10 episodes", in: window) != nil }, limit: 30))
            _ = AccessibilityTree.element(labelled: "Show all 10 episodes", in: window)?.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Show fewer", in: window) != nil }, limit: 60), "never opened")
        }
    }
}

private struct FoldPillHost: View {
    @State private var open = false

    var body: some View {
        FoldPill(label: "Show all 10 episodes", expanded: $open)
    }
}
