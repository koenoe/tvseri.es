import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The update screen (owner, 20 Dec): seven classics that take turns.
    @MainActor
    struct UpdateScreenTests {
        /// Every still the server names is in the app, and its words end
        /// inside the safe area in every pose. Writes `update-<still>-<pose>.png`.
        @Test(arguments: AppScenes.bundledFallback.update.stills)
        func everyStillDrawsInEveryPose(_ still: AppScenes.HeadlineStill) async throws {
            #expect(UpdateStill(rawValue: still.id) != nil, "\(still.id) isn't in the app")
            let scene = AppScenes.bundledFallback.update
            for pose in SnapshotWindow.welcomePoses {
                let window = try SnapshotWindow.show(UpdateScreen(scene: scene, still: still), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["update-words"] != nil }))
                await SnapshotWindow.settle()
                let image = SnapshotWindow.draw(window)
                let words = try #require(SnapshotFrames.frames["update-words"])
                #expect(words.maxY <= pose.size.height && words.maxX <= pose.size.width - pose.bar, "\(still.id) \(pose.name): \(words)")
                SnapshotPNG.save(image, as: "update-\(still.id)-\(pose.name)")
            }
        }
    }
}
