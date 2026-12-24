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
        /// The Duo's three poses, and the closed display on its side (wide
        /// by its shape, with phone-width columns).
        private nonisolated static let poses = SnapshotWindow.all + [SnapshotWindow.Pose(name: "side", size: CGSize(width: 678, height: 466), bar: 66)]

        @Test(arguments: poses)
        func aSkippedRowKeepsItsTitleReadable(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let root = NavigationStack {
                SeriesScreen(id: 136_315, initialSeason: 1)
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(model)
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["skipped-row-text"] != nil }, limit: 600), "\(pose.name): the season never landed")
            await SnapshotWindow.settle()

            let title = try #require(SnapshotFrames.frames["skipped-row-text"], "\(pose.name): no skipped row")
            #expect(title.width >= 60, "\(pose.name): the skipped row's code and title are given \(title.width) pt")

            if SnapshotPNG.folder != nil, let page = WindowSuites.SceneTurnTests.pageScrollView(in: window) {
                page.setContentOffset(CGPoint(x: 0, y: max(0, page.contentOffset.y + title.minY - pose.size.height / 2)), animated: false)
                try await Task.sleep(for: .seconds(1.5))
                SnapshotPNG.save(window, as: "skipped-row-\(pose.name)")
            }
        }
    }
}
