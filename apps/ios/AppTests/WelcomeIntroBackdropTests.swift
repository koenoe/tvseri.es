import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The opening's full-bleed hero leaves the tree once the steps begin:
    /// it once stayed mounted at opacity 0 for the whole run, composited
    /// under every step. It fades out first (no pop), and Back to the
    /// opening brings it back.
    @MainActor
    struct WelcomeIntroBackdropTests {
        @Test(arguments: ["closed", "wide"])
        func theHeroIsGoneAfterTheIntroAndBackOnTheOpening(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let name = WelcomeCoverBackground.introFrameName
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let run = WelcomeRun(at: nil, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            defer { window.isHidden = true }
            let mounted = { SnapshotFrames.mounted[name] ?? 0 }

            let opened = await SnapshotWindow.frames(until: { run.session.welcome != nil && mounted() == 1 }, limit: 600)
            try #require(opened, "\(poseName): the opening never showed its hero (\(mounted()))")
            await SnapshotWindow.settle()

            // Start, as the opening's button does.
            let started = ContinuousClock.now
            withAnimation(.spring(duration: 0.32, bounce: 0)) {
                _ = run.session.flow.advance()
            }
            #expect(!run.session.flow.isOpening, "\(poseName): Start didn't leave the opening")
            await SnapshotWindow.frames(1)
            // Fading, not cut: still there a frame in, unless that frame
            // outlasted the step's 0.32 s slide on a busy machine.
            if ContinuousClock.now - started < .milliseconds(150) {
                #expect(mounted() == 1, "\(poseName): the hero was cut, not faded")
            }
            let gone = await SnapshotWindow.frames(until: { mounted() == 0 }, limit: 240)
            #expect(gone, "\(poseName): the hero stayed mounted under the steps (\(mounted()))")

            withAnimation(.spring(duration: 0.32, bounce: 0)) {
                run.session.flow.back()
            }
            let back = await SnapshotWindow.frames(until: { mounted() == 1 }, limit: 240)
            #expect(back, "\(poseName): Back to the opening didn't bring the hero back")
        }
    }
}
