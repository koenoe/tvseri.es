import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The opening's full-bleed hero leaves the tree once the steps begin:
    /// it once stayed mounted at opacity 0 for the whole run, composited
    /// under every step. It goes as the first step comes in, and Back
    /// to the opening brings it back.
    @MainActor
    struct WelcomeIntroBackdropTests {
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func theHeroIsGoneAfterTheIntroAndBackOnTheOpening(_ pose: SnapshotWindow.Pose) async throws {
            let name = WelcomeCoverBackground.introFrameName
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.clearMounted()
            let run = WelcomeRun(at: nil, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            defer { window.isHidden = true }
            let mounted = { SnapshotFrames.mounted[name] ?? 0 }

            let opened = await SnapshotWindow.frames(until: { run.session.welcome != nil && mounted() == 1 }, limit: 600)
            try #require(opened, "\(pose.name): the opening never showed its hero (\(mounted()))")
            await SnapshotWindow.settle()

            // Start, as the opening's button does.
            withAnimation(.spring(duration: 0.32, bounce: 0)) {
                _ = run.session.flow.advance()
            }
            #expect(!run.session.flow.isOpening, "\(pose.name): Start didn't leave the opening")
            // At once, never fading through the first step (owner, 21 Dec)
            let gone = await SnapshotWindow.frames(until: { mounted() == 0 }, limit: 3)
            #expect(gone, "\(pose.name): the hero lingered under the first step (\(mounted()))")

            withAnimation(.spring(duration: 0.32, bounce: 0)) {
                run.session.flow.back()
            }
            let back = await SnapshotWindow.frames(until: { mounted() == 1 }, limit: 240)
            #expect(back, "\(pose.name): Back to the opening didn't bring the hero back")
        }
    }
}
