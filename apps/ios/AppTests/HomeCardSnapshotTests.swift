import Artwork
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Home's cards of their own on production's art (`DemoHomeData`): the
    /// stills, the Countdown and What's on, closed (466), held tall (669) and
    /// open wide (951), on Home's ground. Writes `<kind>-<pose>-sim.png` to
    /// `SNAPSHOT_DIR`; skipped without it, never gating a run.
    @MainActor
    @Suite(.serialized)
    struct HomeCardSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

        @Test(.enabled(if: folder != nil))
        func everyCardInEveryPose() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            for json in [DemoHomeData.stills, DemoHomeData.countdown(), DemoHomeData.whatsOn] {
                let section = try JSONDecoder().decode(Home.Section.self, from: Data(json.utf8))
                await SnapshotArtwork.load(SnapshotArtwork.cards(section))
                for pose in Self.poses {
                    let card = NavigationStack {
                        ScrollView {
                            HomeSectionView(section: section, retry: {})
                                .padding(.vertical, Spacing.s24)
                        }
                        .background(Color(.ground).ignoresSafeArea())
                    }
                    .environment(DemoServices.model(.signedOut))
                    let window = try SnapshotWindow.show(card, in: SnapshotWindow.Pose(name: pose.name, size: CGSize(width: pose.size.width, height: 700), bar: pose.bar))
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(1200))
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(section.kind.rawValue)-\(pose.name)-sim.png"))
                }
            }
        }
    }
}
