import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome's toast in the welcome itself, beside its action bar: a
    /// 48 pt capsule that ends where the bar's primary pill ends, closed
    /// and open wide, right of the fold on one line, and never sits over the bar (16 Dec: the toast's shape
    /// moved app-wide, so the welcome that set it is checked in place).
    @MainActor
    struct WelcomeToastPlacementTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test func theToastEndsWithTheActionBarAndClearsIt() async throws {
            for pose in SnapshotWindow.welcomePoses {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let run = WelcomeRun(at: .services, model: model)
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
                defer { window.isHidden = true }
                let landed = await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-foot-primary"] != nil }, limit: 600)
                try #require(landed, "\(pose.name): the action bar never drew")

                run.toast.show("Added The Bear to your watchlist", undoLabel: "Undo", undo: {})
                let drawn = await SnapshotWindow.frames(until: { SnapshotFrames.frames["toast"] != nil }, limit: 120)
                try #require(drawn, "\(pose.name): no toast drawn")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["toast"] }, quiet: 10, limit: 120)
                try save(window, "welcome-toast-\(pose.name)")

                let toast = try #require(SnapshotFrames.frames["toast"])
                let primary = try #require(SnapshotFrames.frames["welcome-foot-primary"])
                #expect(abs(toast.height - 48) <= 1, "\(pose.name): the toast is \(toast.height) pt tall")
                #expect(toast.maxY <= primary.minY + 0.5, "\(pose.name): the toast (\(toast)) sits over the bar's pill (\(primary))")
                if pose.name == "wide" {
                    #expect(toast.minX >= pose.size.width / 2, "wide: the toast crosses the fold: \(toast)")
                }
                if pose.name == "closed" || pose.name == "wide" {
                    #expect(abs(toast.maxX - primary.maxX) <= 1, "\(pose.name): the toast ends at \(toast.maxX), the pill at \(primary.maxX)")
                }
            }
        }

        private func save(_ window: UIWindow, _ name: String) throws {
            guard let folderPath = Self.snapshotDir else { return }
            let folder = URL(filePath: folderPath)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}
