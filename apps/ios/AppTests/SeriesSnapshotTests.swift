import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The series page and its sheets on Tulsa King (the boards' series, from
/// the demo stack's recording of production, signed out), per Duo pose, for
/// the board-vs-build pairs: the whole page scrolled a screen at a time and
/// stitched (`series-<pose>-full.png`, each screen too), then each sheet
/// over the page (`sheet-<name>-<pose>.png`). The window itself is drawn, so
/// a presented sheet or the inspector is in the picture. Writes to
/// `SNAPSHOT_DIR`; skipped without it, never gating a run.
@MainActor
struct SeriesSnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
    private static let tulsaKing = 153_312

    @Test(.enabled(if: folder != nil))
    func thePageScrolledThroughPerPose() async throws {
        let folder = try Self.output()
        await SnapshotArtwork.tulsaKing()
        for pose in SnapshotWindow.all {
            try Data().write(to: folder.appending(path: "logs/started-series-\(pose.name)"))
            let window = try SnapshotWindow.show(Self.page(sheet: nil, mode: .signedOut), in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1.5))
            let screens = try await Self.scrollThrough(window)
            for (index, screen) in screens.enumerated() {
                try #require(screen.image.pngData()).write(to: folder.appending(path: "series-\(pose.name)-screen-\(index + 1).png"))
            }
            try #require(Self.stitch(screens, width: pose.size.width).pngData())
                .write(to: folder.appending(path: "series-\(pose.name)-full.png"))
        }
    }

    @Test(.enabled(if: folder != nil))
    func theLoadingPagePerPose() async throws {
        let folder = try Self.output()
        for pose in SnapshotWindow.all {
            let window = try SnapshotWindow.show(Self.page(sheet: nil, mode: .loading), in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1))
            try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "series-\(pose.name)-loading.png"))
        }
    }

    @Test(.enabled(if: folder != nil))
    func eachSheetPerPose() async throws {
        let folder = try Self.output()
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
                try Data().write(to: folder.appending(path: "logs/started-sheet-\(sheet.name)-\(pose.name)"))
                let window = try SnapshotWindow.show(Self.page(sheet: sheet.sheet, mode: .signedOut), in: pose)
                defer { window.isHidden = true }
                // The page, then the sheet's presentation and its pictures.
                try await Task.sleep(for: .seconds(2.5))
                try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "sheet-\(sheet.name)-\(pose.name).png"))
            }
        }
    }

    // MARK: - Harness

    private static func output() throws -> URL {
        let folder = URL(filePath: try #require(folder))
        try FileManager.default.createDirectory(at: folder.appending(path: "logs"), withIntermediateDirectories: true)
        return folder
    }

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

    /// The page's vertical scroll view, a screen at a time from the top to
    /// the foot, each drawn once its pictures have faded in.
    private static func scrollThrough(_ window: UIWindow) async throws -> [(offset: CGFloat, image: UIImage)] {
        let scroll = try #require(pageScrollView(in: window), "no vertical scroll view on the page")
        let top = -scroll.adjustedContentInset.top
        let bottom = max(top, scroll.contentSize.height + scroll.adjustedContentInset.bottom - scroll.bounds.height)
        var offsets: [CGFloat] = []
        var offset = top
        while offset < bottom {
            offsets.append(offset)
            offset += scroll.bounds.height
        }
        offsets.append(bottom)
        var screens: [(offset: CGFloat, image: UIImage)] = []
        for offset in offsets {
            scroll.setContentOffset(CGPoint(x: scroll.contentOffset.x, y: offset), animated: false)
            try await Task.sleep(for: .seconds(1))
            screens.append((offset - top, SnapshotWindow.draw(window)))
        }
        return screens
    }

    private static func pageScrollView(in view: UIView) -> UIScrollView? {
        var best: UIScrollView?
        var queue = [view]
        while !queue.isEmpty {
            let next = queue.removeFirst()
            if let scroll = next as? UIScrollView,
               scroll.contentSize.height > scroll.bounds.height,
               scroll.bounds.width >= view.bounds.width * 0.9,
               scroll.contentSize.height > (best?.contentSize.height ?? 0) {
                best = scroll
            }
            queue.append(contentsOf: next.subviews)
        }
        return best
    }

    /// The screens laid at their offsets, later ones over earlier ones.
    private static func stitch(_ screens: [(offset: CGFloat, image: UIImage)], width: CGFloat) -> UIImage {
        let height = (screens.last.map { $0.offset + $0.image.size.height }) ?? 0
        return UIGraphicsImageRenderer(size: CGSize(width: width, height: height)).image { _ in
            for screen in screens {
                screen.image.draw(at: CGPoint(x: 0, y: screen.offset))
            }
        }
    }
}
