import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Discover and every landing kind in the three poses on the demo stack
    /// (the contract's answers): the hub, each landing and each kind's index.
    /// `SNAPSHOT_DIR` keeps the PNGs.
    @MainActor
    struct DiscoverSnapshotTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test func discoverRendersInEveryPose() async throws {
            await SnapshotArtwork.discover()
            for pose in SnapshotWindow.all {
                let root = DiscoverRoot().environment(DemoServices.model(.signedOut))
                try await shoot(root, name: "discover", pose: pose, loaded: "duration", slices: 8)
            }
        }

        @Test(arguments: LandingKind.allCases.filter { $0 != .unknown })
        func everyLandingRendersInEveryPose(_ kind: LandingKind) async throws {
            await SnapshotArtwork.landing(kind)
            for pose in SnapshotWindow.all {
                let root = NavigationStack {
                    LandingScreen(kind: kind, slug: DemoDiscoverData.slug(kind))
                        .toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut))
                try await shoot(root, name: "landing-\(kind.rawValue)", pose: pose, loaded: "landing-end", slices: 4)
            }
        }

        @Test(arguments: LandingKind.allCases.filter(\.hasIndex))
        func everyIndexRendersInEveryPose(_ kind: LandingKind) async throws {
            for pose in SnapshotWindow.all {
                let root = NavigationStack {
                    LandingIndexScreen(kind: kind)
                        .toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut))
                try await shoot(root, name: "landing-index-\(kind.rawValue)", pose: pose, loaded: "index-chips")
            }
        }

        /// Shows `root` until its answer has drawn the block `loaded` (not
        /// its ghost, not the unavailable screen), then shoots it, and with
        /// `slices` that many screens further down as `-s1`, `-s2`…
        private func shoot(_ root: some View, name: String, pose: SnapshotWindow.Pose, loaded: String, slices: Int = 0) async throws {
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            let drawn = await SnapshotWindow.frames { SnapshotFrames.frames[loaded] != nil }
            #expect(drawn, "\(name) \(pose.name): the answer never drew \(loaded)")
            try await Task.sleep(for: .milliseconds(1500))
            let image = SnapshotWindow.draw(window)
            #expect(image.size == pose.size)
            let png = try #require(image.pngData())
            #expect(!png.isEmpty)
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try png.write(to: folder.appending(path: "\(name)-\(pose.name).png"))
                guard slices > 0, let scroll = SnapshotWindow.primaryScroll(in: window) else { return }
                let maxY = max(0, scroll.contentSize.height - scroll.bounds.height)
                for slice in 1...slices where maxY > CGFloat(slice - 1) * pose.size.height * 0.85 {
                    scroll.setContentOffset(CGPoint(x: 0, y: min(maxY, CGFloat(slice) * pose.size.height * 0.85)), animated: false)
                    try await Task.sleep(for: .milliseconds(400))
                    try SnapshotWindow.draw(window).pngData()?.write(to: folder.appending(path: "\(name)-\(pose.name)-s\(slice).png"))
                }
            }
        }
    }
}
