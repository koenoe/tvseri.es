import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Start moves the opening away as one page (owner, 21 Dec: it crossfaded
    /// into the first step, and the press froze four frames first).
    @MainActor
    struct WelcomeStartTests {
        /// The hero is gone with the slide, not after it, and the slide
        /// itself misses no frame.
        @Test func startIsOneStepSlide() async throws {
            let name = WelcomeCoverBackground.introFrameName
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            AccessibilityTree.enable()
            // Real art, so its slide is part of what is timed
            let art = "/mNHRGO1gFpR2CYZdANe72kcKq7G.jpg"
            let answer = DemoWelcomeData.welcome.replacingOccurrences(of: "/ds_pluribus_bd.jpg", with: art)
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome": answer])
            await model.refresh()
            let run = WelcomeRun(at: nil, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let mounted = { SnapshotFrames.mounted[name] ?? 0 }
            try #require(await SnapshotWindow.frames(until: { run.session.welcome != nil && mounted() == 1 && run.settings.services != nil }, limit: 600))
            await SnapshotWindow.settle()
            await SnapshotWindow.frames(60)

            let label = try #require(run.session.welcome?.intro.start)
            let start = try #require(AccessibilityTree.first(in: window) { $0 == label })
            let frames = FrameGaps()
            let pressed = ContinuousClock.now
            #expect(start.accessibilityActivate())
            var heroGone: Duration?
            for _ in 0..<60 {
                await SnapshotWindow.frames(1)
                if heroGone == nil, mounted() == 0 { heroGone = ContinuousClock.now - pressed }
            }
            let report = frames.stop()
            Measures.record("welcome start closed: hero gone after \(heroGone.map { "\($0.ms)" } ?? "-") ms, first frame \(report.firstFrame.ms) ms, \(report.dropped) dropped at \(Int(report.rate)) Hz, longest \(report.longest.ms) ms at \(report.longestAt); drops [\(report.dropsLine)]")
            #expect(run.session.flow.index == 0, "Start didn't reach the first step")
            #expect(report.droppedAfterFirst == 0, "\(report.droppedAfterFirst) dropped in the slide: [\(report.dropsLine)]")

            let backLabel = try #require(run.session.welcome?.actions.back)
            let back = try #require(AccessibilityTree.first(in: window) { $0 == backLabel })
            let backFrames = FrameGaps()
            #expect(back.accessibilityActivate())
            await SnapshotWindow.frames(60)
            let backReport = backFrames.stop()
            Measures.record("welcome back closed: first frame \(backReport.firstFrame.ms) ms, \(backReport.dropped) dropped; drops [\(backReport.dropsLine)]")
            #expect(run.session.flow.isOpening && mounted() == 1, "Back didn't bring the opening in")
            #expect(backReport.droppedAfterFirst == 0, "\(backReport.droppedAfterFirst) dropped on the way back: [\(backReport.dropsLine)]")
        }
    }
}
