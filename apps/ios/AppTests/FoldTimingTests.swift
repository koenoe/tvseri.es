import SwiftUI
import Testing
@testable import tvseries

/// The fold's timings as DESIGN.md (Motion, Leaving the flow) gives them
/// from the web's `fold.ts`: a part fades and lifts 4 pt in 120 ms
/// ease-out, then its gap shuts in 240 ms on the sheet ease,
/// cubic-bezier(0.32, 0.72, 0, 1).
@MainActor
struct FoldTimingTests {
    @Test func theFoldRunsTheWebsTimings() {
        let sheetEase = { (duration: Double) in Animation.timingCurve(0.32, 0.72, 0, 1, duration: duration) }
        #expect(Fold.fade == .easeOut(duration: 0.12))
        #expect(Fold.lift == -4)
        #expect(Fold.shut == sheetEase(0.24))
    }
}
