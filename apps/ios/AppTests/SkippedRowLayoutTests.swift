import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A skipped episode's row says which episode it is in every pose
    /// (owner, 11 Dec, The Apprentice held tall: a still, "S", and a wide
    /// "Skipped" pill). The Bear's signed-in season with a skipped episode,
    /// on the live series page: the row's code and title keep at least
    /// 60 pt beside or under the pill.
    @MainActor
    @Suite struct SkippedRowLayoutTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        /// "before" or "after", for the compare folder's pairs.
        private nonisolated static let stage = ProcessInfo.processInfo.environment["SNAPSHOT_STAGE"] ?? "now"

        /// The Duo's three poses, and the closed display on its side (wide
        /// by its shape, with phone-width columns).
        private static let poses = SnapshotWindow.all + [SnapshotWindow.Pose(name: "side", size: CGSize(width: 678, height: 466), bar: 66)]

        @Test(arguments: ["closed", "tall", "wide", "side"])
        func aSkippedRowKeepsItsTitleReadable(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            let root = NavigationStack {
                SeriesScreen(id: 136_315, initialSeason: 1)
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(model)
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(3))

            let title = try #require(SnapshotFrames.frames["skipped-row-text"], "\(poseName): no skipped row")
            #expect(title.width >= 60, "\(poseName): the skipped row's code and title are given \(title.width) pt")

            if let folder = Self.folder, let page = WindowSuites.SceneTurnTests.pageScrollView(in: window) {
                page.setContentOffset(CGPoint(x: 0, y: max(0, page.contentOffset.y + title.minY - pose.size.height / 2)), animated: false)
                try await Task.sleep(for: .seconds(1.5))
                let directory = URL(filePath: folder)
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                try #require(SnapshotWindow.draw(window).pngData())
                    .write(to: directory.appending(path: "skipped-row-\(poseName)-\(Self.stage).png"))
            }
        }
    }
}
