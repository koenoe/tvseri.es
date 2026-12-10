import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The looks the landing links changed, per Duo pose (closed, tall, wide),
/// on Tulsa King (the boards' series): the lower band, whose keyword chips
/// now read white where they open a theme and white/60 where they don't,
/// as the web's `ChipCloud`, with Information's country, language and
/// network as links that look like the words. Writes
/// `landing-links-lowerband-<pose>.png` to `SNAPSHOT_DIR`; skipped without
/// it, never gating a run. What's on's "All on" is in `HomeToySnapshotTests`
/// (`toy-whats-on-<pose>-sim.png`).
extension WindowSuites {
    @MainActor
    @Suite(.serialized)
    struct LandingLinkSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

        @Test(.enabled(if: folder != nil))
        func theLowerBandPerPose() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            let series = try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8))
            for pose in Self.poses {
                let root = NavigationStack {
                    ScrollView {
                        LowerBand(series: series)
                    }
                    .background(Color(ink: series.art.backdropColor))
                }
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1200))
                try #require(SnapshotWindow.draw(window).pngData())
                    .write(to: folder.appending(path: "landing-links-lowerband-\(pose.name).png"))
            }
        }
    }
}
