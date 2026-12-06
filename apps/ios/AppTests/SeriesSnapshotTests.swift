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

    /// Each pose with the trailing room the boards give the Duo's vertical
    /// bar (closed and open wide: content ends 98 from the edge, the page's
    /// 32 inside a 66 inset; held tall the bars are top and bottom). The
    /// simulator's own insets for a window of this size aren't the device's.
    private static let poses: [(name: String, size: CGSize, bar: CGFloat)] = [
        ("closed", CGSize(width: 466, height: 678), 66),
        ("tall", CGSize(width: 669, height: 951), 0),
        ("wide", CGSize(width: 951, height: 669), 66),
    ]

    @Test(.enabled(if: folder != nil))
    func thePageScrolledThroughPerPose() async throws {
        let folder = try Self.output()
        await SnapshotArtwork.tulsaKing()
        for pose in Self.poses {
            try Data().write(to: folder.appending(path: "logs/started-series-\(pose.name)"))
            let window = try Self.window(size: pose.size, root: Self.page(sheet: nil, mode: .signedOut, bar: pose.bar))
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
        for pose in Self.poses {
            let window = try Self.window(size: pose.size, root: Self.page(sheet: nil, mode: .loading, bar: pose.bar))
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1))
            try #require(Self.draw(window).pngData()).write(to: folder.appending(path: "series-\(pose.name)-loading.png"))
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
        ]
        for pose in Self.poses {
            for sheet in sheets {
                try Data().write(to: folder.appending(path: "logs/started-sheet-\(sheet.name)-\(pose.name)"))
                let window = try Self.window(size: pose.size, root: Self.page(sheet: sheet.sheet, mode: .signedOut, bar: pose.bar))
                defer { window.isHidden = true }
                // The page, then the sheet's presentation and its pictures.
                try await Task.sleep(for: .seconds(2.5))
                try #require(Self.draw(window).pngData()).write(to: folder.appending(path: "sheet-\(sheet.name)-\(pose.name).png"))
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
    private static func page(sheet: SeriesSheet?, mode: DemoServices.Mode, bar: CGFloat) -> some View {
        NavigationStack {
            SeriesScreen(id: tulsaKing)
                .toolbarVisibility(.hidden, for: .navigationBar)
        }
        .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: sheet))
        .environment(DemoServices.model(mode))
        .windowLayout()
        .tint(.white)
        .safeAreaPadding(.trailing, bar)
    }

    private static func window(size: CGSize, root: some View) throws -> UIWindow {
        let controller = UIHostingController(rootView: root)
        // The simulator's screen insets aren't the Duo's: the page gets only
        // the bar room each pose's board gives it (`page(bar:)`).
        controller.safeAreaRegions = []
        controller.view.backgroundColor = UIColor(named: "Ground")
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        return window
    }

    /// The whole window, presented sheets and inspectors included.
    private static func draw(_ window: UIWindow) -> UIImage {
        UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
            _ = window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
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
            screens.append((offset - top, draw(window)))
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
