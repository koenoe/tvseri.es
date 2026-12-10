import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Discover and every landing kind in the three poses on the demo stack
    /// (the contract's answers): the hub with its lens pills closed and held
    /// tall and its panel open wide, each landing and each kind's index.
    /// `SNAPSHOT_DIR` keeps the PNGs.
    @MainActor
    struct DiscoverSnapshotTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test func discoverRendersInEveryPose() async throws {
            await SnapshotArtwork.discover()
            for pose in SnapshotWindow.all {
                let root = DiscoverRoot().environment(DemoServices.model(.signedOut))
                try await shoot(root, name: "discover", pose: pose, loaded: "lens-grid", slices: 4)
            }
        }

        /// The lenses whose tiles carry TMDB art in the contract (Duration's
        /// is the stub's): the backdrop's dim, a tile's focus and the poster
        /// deck, closed and open wide. (The networks' wordmarks are the
        /// stub's, so their names show.)
        @Test(arguments: [LandingKind.decade, .network, .theme])
        func aLensWithArtRenders(_ lens: LandingKind) async throws {
            await SnapshotArtwork.discover()
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                let root = DiscoverRoot(lens: lens).environment(DemoServices.model(.signedOut))
                try await shoot(root, name: "discover-\(lens.rawValue)", pose: pose, loaded: "lens-grid")
            }
        }

        /// Open wide the name and the lenses are the panel's, left of the
        /// fold, and the page's grid starts after the fold band.
        @Test func openWideTheNameSitsInThePanelAndTheGridAfterTheFold() async throws {
            let model = DemoServices.model(.signedOut)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(DiscoverRoot().environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames { SnapshotFrames.frames["lens-grid"] != nil })
            // Settled: the window's first pass lays out before its pose.
            try await Task.sleep(for: .milliseconds(1500))
            let grid = try #require(SnapshotFrames.frames["lens-grid"])
            // Its tiles start right of the fold band (455 + 40), at the
            // page margin (the frame holds the margin).
            #expect(abs(grid.minX + Spacing.page - (455 + 40)) <= FrameParity.tolerance)
            #expect(SnapshotFrames.frames["discover-title"].map { $0.minX < 455 } == true)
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
