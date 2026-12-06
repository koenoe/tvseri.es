import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The screens under review (Home, the series page) on the demo
    /// stack (production's answers as recorded, signed out), drawn from a
    /// window of each pose's size: open tall (669 × 951) and open wide
    /// (951 × 669), and closed (466 × 678) as a pair, loading beside loaded.
    /// Without the TabView and the series page's system bar: a snapshot window
    /// can't place the Duo's bars (it drew them clipped at the top-left), so the
    /// bars are checked on the device. Writes PNGs to `SNAPSHOT_DIR`
    /// (`TEST_RUNNER_SNAPSHOT_DIR`); skipped without it, never gating a run.
    @MainActor
    struct PoseSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private enum Screen: CaseIterable {
            case series, home
            /// The series hero on bright art (South Park's), for the shade's legibility.
            case seriesBright
        }

        @Test(.enabled(if: folder != nil))
        func theScreensUnderReview() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            try FileManager.default.createDirectory(at: folder.appending(path: "logs"), withIntermediateDirectories: true)
            for screen in Screen.allCases {
                await artwork(for: screen)
                let shots: [(name: String, size: CGSize, mode: DemoServices.Mode)] = [
                    // Wide first: the pose of the P0 freeze, so a hang there
                    // shows as the last marker before anything else is drawn.
                    ("wide", CGSize(width: 951, height: 669), .signedOut),
                    ("tall", CGSize(width: 669, height: 951), .signedOut),
                    ("closed-loading", CGSize(width: 466, height: 678), .loading),
                    ("closed-loaded", CGSize(width: 466, height: 678), .signedOut),
                ]
                for shot in shots where screen != .seriesBright || shot.mode != .loading {
                    // Which shot a hung run was drawing: the last marker written.
                    try Data().write(to: folder.appending(path: "logs/started-\(screen)-\(shot.name)"))
                    // Open wide, also two screens further down: the panes that
                    // meet at the fold (cast, the wall, storyline, information).
                    let screens = shot.name == "wide" && screen != .seriesBright ? 3 : 1
                    let images = try await render(screen, size: shot.size, mode: shot.mode, screens: screens)
                    for (index, image) in images.enumerated() {
                        let suffix = index == 0 ? "" : "-scrolled-\(index)"
                        try #require(image.pngData()).write(to: folder.appending(path: "\(screen)-\(shot.name)\(suffix)-sim.png"))
                    }
                }
            }
        }

        /// Every picture the screen draws, in the cache before its snapshot.
        private func artwork(for screen: Screen) async {
            switch screen {
            case .home: await SnapshotArtwork.home()
            case .series: await SnapshotArtwork.series()
            case .seriesBright: await SnapshotArtwork.series(bright: true)
            }
        }

        /// Shows a screen in a window of the pose's size and snapshots it once
        /// its pictures are drawn: they come from the cache, so the wait only
        /// covers the 0.6 s fade-in.
        private func render(_ screen: Screen, size: CGSize, mode: DemoServices.Mode, screens: Int) async throws -> [UIImage] {
            let model = DemoServices.model(mode)
            let root = Group {
                switch screen {
                case .home: HomeRoot()
                case .series:
                    NavigationStack { SeriesScreen(id: 136_315).toolbarVisibility(.hidden, for: .navigationBar) }
                case .seriesBright:
                    NavigationStack { SeriesScreen(id: 2190).toolbarVisibility(.hidden, for: .navigationBar) }
                }
            }
            .environment(model)
            .windowLayout()
            .tint(.white)
            let controller = UIHostingController(rootView: root)
            controller.view.backgroundColor = UIColor(named: "Ground")
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(origin: .zero, size: size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))
            // The window as drawn on screen, the way the app's frame recorder
            // takes it: no snapshot strategy that re-hosts the controller and
            // waits on a callback (a run that hung at the first shot).
            let format = UIGraphicsImageRendererFormat()
            format.scale = window.screen.scale
            var images: [UIImage] = []
            for index in 0..<screens {
                if index > 0, let scroll = Self.pageScroll(in: window) {
                    let bottom = max(0, scroll.contentSize.height - scroll.bounds.height)
                    scroll.setContentOffset(CGPoint(x: 0, y: min(bottom, CGFloat(index) * size.height * 0.9)), animated: false)
                    try await Task.sleep(for: .milliseconds(1200))
                }
                images.append(UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
                    window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
                })
            }
            return images
        }

        /// The page's own scroll view: the tallest vertical one.
        private static func pageScroll(in view: UIView) -> UIScrollView? {
            var best: UIScrollView?
            var stack = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView, scroll.contentSize.height > scroll.bounds.height,
                   scroll.contentSize.height > (best?.contentSize.height ?? 0) {
                    best = scroll
                }
                stack.append(contentsOf: next.subviews)
            }
            return best
        }
    }
}
