import Core
import SnapshotSupport
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The app at the Duo's three pose sizes (closed 466 × 678, open tall
/// 669 × 951, open wide 951 × 669) on the demo stack (the contract
/// fixtures, no sign-in), through Point-Free's snapshot strategies: Home,
/// the series page and Search, each in the real shell with its tab bar.
/// Writes PNGs to `SNAPSHOT_DIR` (`TEST_RUNNER_SNAPSHOT_DIR`) for the
/// compare folder; skipped without it, so it never gates a normal run.
@MainActor
struct PoseSnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    private static let poses: [(name: String, size: CGSize)] = [
        ("closed", CGSize(width: 466, height: 678)),
        ("tall", CGSize(width: 669, height: 951)),
        ("wide", CGSize(width: 951, height: 669)),
    ]

    private static let screens: [(name: String, start: LaunchOptions)] = [
        ("home", LaunchOptions()),
        ("series", LaunchOptions(openSeries: 1)),
        ("search", LaunchOptions(searchQuery: "the")),
    ]

    @Test(.enabled(if: folder != nil))
    func everyScreenAtEveryPose() async throws {
        let folder = try #require(Self.folder)
        for screen in Self.screens {
            for pose in Self.poses {
                let image = try await render(screen.start, size: pose.size)
                let url = URL(filePath: folder).appending(path: "\(screen.name)-\(pose.name)-sim.png")
                try #require(image.pngData()).write(to: url)
            }
        }
    }

    /// Shows the shell in a window of the pose's size, waits for the demo
    /// answers and the art, then snapshots it.
    private func render(_ start: LaunchOptions, size: CGSize) async throws -> UIImage {
        let model = DemoServices.model(.signedOut)
        let root = AppRoot()
            .environment(model)
            .environment(\.launchOptions, start)
        let controller = UIHostingController(rootView: root)
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        try await Task.sleep(for: .seconds(4))
        let image = try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<UIImage, Error>) in
            Snapshotting<UIViewController, UIImage>.image(drawHierarchyInKeyWindow: true, size: size)
                .snapshot(controller)
                .run { continuation.resume(returning: $0) }
        }
        window.isHidden = true
        return image
    }
}
