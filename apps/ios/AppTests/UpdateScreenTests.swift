import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The update screen (owner, 20 Dec): seven classics that take turns.
    @MainActor
    struct UpdateScreenTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// Every still is in the app, and its words end inside the safe area
        /// in every pose. Writes `update-<still>-<pose>.png`.
        @Test(arguments: UpdateStill.allCases)
        func everyStillDrawsInEveryPose(_ still: UpdateStill) async throws {
            #expect(UIImage(resource: still.image).size.width > 0)
            for pose in SnapshotWindow.welcomePoses {
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(UpdateScreen(still: still), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(250))
                let image = SnapshotWindow.draw(window)
                let words = try #require(SnapshotFrames.frames["update-words"])
                #expect(words.maxY <= pose.size.height && words.maxX <= pose.size.width - pose.bar, "\(still) \(pose.name): \(words)")
                if let dir = Self.snapshotDir {
                    let folder = URL(filePath: dir)
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    SnapshotPNG.write(image, to: folder.appending(path: "update-\(still)-\(pose.name).png"))
                }
            }
        }
    }
}
