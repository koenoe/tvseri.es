import Artwork
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Start moves as every step does (owner, 21 Dec), and its press doesn't
    /// stall.
    @MainActor
    struct WelcomeStartTests {
        /// The hero is gone with the slide, not after it, and the slide
        /// itself misses no frame.
        @Test func startIsOneStepSlide() async throws {
            let name = WelcomeCoverBackground.introFrameName
            SnapshotFrames.clearMounted()
            AccessibilityTree.enable()
            // Art of a backdrop's size, so its slide is part of what is timed
            PairShots.seed()
            let art = try #require(URL(string: PairShots.artURL))
            let answer = DemoWelcomeData.welcome.replacing(/https:[^"]*ds_pluribus_bd\.jpg/) { _ in PairShots.artURL }
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome": answer])
            await model.refresh()
            let run = WelcomeRun(at: nil, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let mounted = { SnapshotFrames.mounted[name] ?? 0 }
            try #require(await SnapshotWindow.frames(until: { run.session.welcome != nil && mounted() == 1 && run.settings.services != nil }, limit: 600))
            await SnapshotWindow.settle()
            await SnapshotWindow.frames(60)
            try #require(run.session.top?.backdrop == PairShots.artURL && ArtworkCache.isInMemory(art, slot: .hero), "the opening has no art")

            let intro = try #require(run.session.welcome?.intro)
            let actions = try #require(run.session.welcome?.actions)
            let picked = run.settings.services?.selected.count ?? 0
            func press(_ label: String) throws {
                #expect(try #require(AccessibilityTree.first(in: window) { $0 == label }).accessibilityActivate())
            }
            func timed(_ name: String, _ label: String) async throws -> Int {
                let frames = FrameGaps()
                try press(label)
                await SnapshotWindow.frames(60)
                let report = frames.stop()
                Measures.record("welcome \(name) closed: first frame \(report.firstFrame.ms) ms, \(report.dropped) dropped at \(Int(report.rate)) Hz; drops [\(report.dropsLine)]")
                return report.droppedAfterFirst
            }

            // Twice, and the better counts: a stall of the app's own is in
            // both, the machine's in one
            var forward: [Int] = [], back: [Int] = []
            for _ in 0..<2 {
                forward.append(try await timed("start", intro.start))
                #expect(run.session.flow.index == 0 && mounted() == 0, "Start didn't leave the opening")
                // On to the second step and back: the move Start is held
                // against, on the film
                try press(run.session.flow.primaryLabel(picked: picked, actions: actions))
                await SnapshotWindow.frames(60)
                #expect(run.session.flow.index == 1, "Continue didn't reach the second step")
                try press(actions.back)
                await SnapshotWindow.frames(60)
                back.append(try await timed("back", actions.back))
                #expect(run.session.flow.isOpening && mounted() == 1, "Back didn't bring the opening in")
            }
            #expect(forward.min() == 0, "Start dropped \(forward) in its slides")
            #expect(back.min() == 0, "Back dropped \(back) in its slides")
        }
    }
}
