import Core
import SnapshotSupport
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The app's screens at the Duo's three pose sizes (closed 466 × 678, open
/// tall 669 × 951, open wide 951 × 669) on the demo stack (production's
/// answers as recorded, signed out), through Point-Free's snapshot
/// strategies: Home, the series page and Search, each in its own stack.
/// Without the TabView: a snapshot window can't place the Duo's system bar
/// (it drew the tab items clipped at the top-left), so the bars are checked
/// live (simulator closed, the Duo open). Writes PNGs to `SNAPSHOT_DIR`
/// (`TEST_RUNNER_SNAPSHOT_DIR`); skipped without it, never gating a run.
@MainActor
struct PoseSnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    private static let poses: [(name: String, size: CGSize)] = [
        ("closed", CGSize(width: 466, height: 678)),
        ("tall", CGSize(width: 669, height: 951)),
        ("wide", CGSize(width: 951, height: 669)),
    ]

    private enum Screen: CaseIterable {
        case home, series, search
    }

    @Test(.enabled(if: folder != nil))
    func everyScreenAtEveryPose() async throws {
        let folder = try #require(Self.folder)
        for screen in Screen.allCases {
            for pose in Self.poses {
                let image = try await render(screen, size: pose.size)
                let url = URL(filePath: folder).appending(path: "\(screen)-\(pose.name)-sim.png")
                try #require(image.pngData()).write(to: url)
            }
            // The loading state beside the loaded page, closed: the same boxes.
            let closed = CGSize(width: 466, height: 678)
            for (state, mode) in [("loading", DemoServices.Mode.loading), ("loaded", .signedOut)] {
                let image = try await render(screen, size: closed, mode: mode)
                let url = URL(filePath: folder).appending(path: "\(screen)-closed-\(state)-sim.png")
                try #require(image.pngData()).write(to: url)
            }
        }
    }

    /// Shows a screen in a window of the pose's size, waits for the demo
    /// answers and the full-size art (not only the ambient's small copy),
    /// then snapshots it.
    private func render(_ screen: Screen, size: CGSize, mode: DemoServices.Mode = .signedOut) async throws -> UIImage {
        let model = DemoServices.model(mode)
        let root = Group {
            switch screen {
            case .home: HomeRoot()
            case .series:
                // The bar's Back and [Share · ⋯] are system items: checked live.
                NavigationStack { SeriesScreen(id: 136_315).toolbarVisibility(.hidden, for: .navigationBar) }
            case .search: SearchRoot(query: .constant("dexter"))
            }
        }
        .environment(model)
        .environment(\.kitWide, size.width >= 768)
        .tint(.white)
        let controller = UIHostingController(rootView: root)
        // Behind the transparent bar: the panel's white on Search, the ground elsewhere.
        controller.view.backgroundColor = screen == .search ? .white : UIColor(named: "Ground")
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        try await Task.sleep(for: .seconds(mode == .loading ? 2 : 15))
        let image = try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<UIImage, Error>) in
            Snapshotting<UIViewController, UIImage>.image(drawHierarchyInKeyWindow: true, size: size)
                .snapshot(controller)
                .run { continuation.resume(returning: $0) }
        }
        window.isHidden = true
        return image
    }
}
