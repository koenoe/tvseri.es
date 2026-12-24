import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The series page and its sheets on Tulsa King (the boards' series, from
    /// the demo stack's recording of production, signed out), per Duo pose, for
    /// the board-vs-build pairs: the whole page scrolled a screen at a time and
    /// stitched (`series-<pose>-full.png`, each screen too), then each sheet
    /// over the page (`sheet-<name>-<pose>.png`). The window itself is drawn, so
    /// a presented sheet or the inspector is in the picture. Writes to
    /// `SNAPSHOT_DIR`; skipped without it, never gating a run.
    @MainActor
    struct SeriesSnapshotTests {
        private static let tulsaKing = 153_312

        @Test(.enabled(if: SnapshotPNG.folder != nil))
        func thePageScrolledThroughPerPose() async throws {
            await SnapshotArtwork.tulsaKing()
            for pose in SnapshotWindow.all {
                let window = try SnapshotWindow.show(Self.page(sheet: nil, mode: .signedOut), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .seconds(1.5))
                let screens = try await PageScroll.screens(of: window)
                for (index, screen) in screens.enumerated() {
                    SnapshotPNG.save(screen.image, as: "series-\(pose.name)-screen-\(index + 1)")
                }
                SnapshotPNG.save(PageScroll.stitch(screens, width: pose.size.width), as: "series-\(pose.name)-full")
            }
        }

        @Test(.enabled(if: SnapshotPNG.folder != nil))
        func theLoadingPagePerPose() async throws {
            for pose in SnapshotWindow.all {
                let window = try SnapshotWindow.show(Self.page(sheet: nil, mode: .loading), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .seconds(1))
                SnapshotPNG.save(window, as: "series-\(pose.name)-loading")
            }
        }

        @Test(.enabled(if: SnapshotPNG.folder != nil))
        func eachSheetPerPose() async throws {
            await SnapshotArtwork.tulsaKing()
            let sheets: [(name: String, sheet: SeriesSheet)] = [
                ("credits", .credits),
                ("synopsis", .storyline),
                ("remote", .remote),
                ("episode", .episode(Episode.Ref(seasonNumber: 4, episodeNumber: 1))),
                ("history", .history(season: nil)),
            ]
            for pose in SnapshotWindow.all {
                // Open wide the Remote is the bar's ⋯ popover, and the snapshot
                // hides the bar (a snapshot window clips it), so the popover has
                // no anchor there; it's checked on the device.
                for sheet in sheets where !(pose.name == SnapshotWindow.wide.name && sheet.name == "remote") {
                    let window = try SnapshotWindow.show(Self.page(sheet: sheet.sheet, mode: .signedOut), in: pose)
                    defer { window.isHidden = true }
                    // The page, then the sheet's presentation and its pictures.
                    try await Task.sleep(for: .seconds(2.5))
                    SnapshotPNG.save(window, as: "sheet-\(sheet.name)-\(pose.name)")
                }
            }
        }

        // MARK: - Harness

        /// The series page in its stack, opening `sheet` once the series is in
        /// (Debug's start, `LaunchOptions.openSheet`).
        private static func page(sheet: SeriesSheet?, mode: DemoServices.Mode) -> some View {
            NavigationStack {
                SeriesScreen(id: tulsaKing)
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: sheet))
            .environment(DemoServices.model(mode))
        }
    }
}
