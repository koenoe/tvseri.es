import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Today's toy, each kind in each pose (closed 466, tall 669, wide 951), on
    /// the demo's toys (`DemoToyData`, the contract fixtures), for the board
    /// pairs ("10 · Toy · …"). Writes `toy-<kind>-<pose>-sim.png` to
    /// `SNAPSHOT_DIR`; skipped without it, never gating a run.
    @MainActor
    @Suite(.serialized)
    struct HomeToySnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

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
                    let image = try await render(root, in: SnapshotWindow.Pose(name: pose.name, size: CGSize(width: pose.size.width, height: 700), bar: pose.bar))
                    try #require(image.pngData()).write(to: folder.appending(path: "toy-\(kind.name)-\(pose.name)-sim.png"))
                }
            }
        }

        /// The shared pose window (`SnapshotWindow`), drawn once settled.
        private func render(_ view: some View, in pose: SnapshotWindow.Pose) async throws -> UIImage {
            let window = try SnapshotWindow.show(view, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))
            return SnapshotWindow.draw(window)
        }
    }
}
