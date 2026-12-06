import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Today's toy, each kind in each pose (closed 466, tall 669, wide 951), on
/// the demo's toys (`DemoToyData`, the contract fixtures), for the board
/// pairs ("10 · Toy · …"). Writes `toy-<kind>-<pose>-sim.png` to
/// `SNAPSHOT_DIR`; skipped without it, never gating a run.
@MainActor
@Suite(.serialized)
struct HomeToySnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    private static let poses: [(name: String, width: CGFloat)] = [
        ("closed", 466),
        ("tall", 669),
        ("wide", 951),
    ]

    @Test(.enabled(if: folder != nil))
    func everyToyInEveryPose() async throws {
        let folder = URL(filePath: try #require(Self.folder))
        for kind in DemoToyData.all {
            let toy = try JSONDecoder().decode(Home.Toy.self, from: Data(kind.json.utf8))
            for pose in Self.poses {
                let root = NavigationStack {
                    ScrollView {
                        ToyCard(toy: toy)
                            .padding(.vertical, Spacing.s24)
                    }
                }
                .environment(DemoServices.model(.signedOut))
                let image = try await render(root, size: CGSize(width: pose.width, height: 700))
                try #require(image.pngData()).write(to: folder.appending(path: "toy-\(kind.name)-\(pose.name)-sim.png"))
            }
        }
    }

    /// As HomeSnapshotTests: the window drawn directly, at the screen's scale.
    private func render(_ view: some View, size: CGSize) async throws -> UIImage {
        let controller = UIHostingController(rootView: view.windowLayout().tint(.white))
        controller.view.backgroundColor = UIColor(named: "Ground")
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        defer { window.isHidden = true }
        try await Task.sleep(for: .milliseconds(1200))
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        return UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
    }
}
