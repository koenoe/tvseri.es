import Artwork
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Today's feature cards for their board pairs: each kind the app draws
    /// (`DemoFeatureData`, the contract fixtures with production's art) closed
    /// (466), held tall (669) and open wide (951), on Home's ground. Writes
    /// `feature-<kind>-<pose>-sim.png` to `SNAPSHOT_DIR`; skipped without it,
    /// never gating a run.
    @MainActor
    @Suite(.serialized)
    struct HomeFeatureSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]
        private static let kinds: [(name: String, kind: Home.Feature.Kind)] = [
            ("archive", .archive), ("did-you-know", .didYouKnow), ("stills", .stills), ("countdown", .countdown),
            ("binge", .binge),
        ]

        @Test(.enabled(if: folder != nil))
        func everyFeatureCard() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            let features = try Self.kinds.map { entry in (entry.name, try #require(try DemoFeatureData.feature(entry.kind))) }
            await artwork(features.map { $0.1 })
            for pose in Self.poses {
                for (name, feature) in features {
                    let card = NavigationStack {
                        ScrollView {
                            FeatureCard(feature: feature)
                                .padding(.vertical, Spacing.s24)
                        }
                        .background(Color(.ground).ignoresSafeArea())
                    }
                    .environment(DemoServices.model(.signedOut))
                    // The binge stacks taller on a phone; the screen is 951 tall.
                    let height: CGFloat = name == "binge" ? 950 : 700
                    let image = try await render(card, in: SnapshotWindow.Pose(name: pose.name, size: CGSize(width: pose.size.width, height: height), bar: pose.bar))
                    try #require(image.pngData()).write(to: folder.appending(path: "feature-\(name)-\(pose.name)-sim.png"))
                }
            }
        }

        /// Every picture the cards draw, in the cache before the snapshots.
        private func artwork(_ features: [Home.Feature]) async {
            var pictures: [(String, DecodeSlot)] = []
            for feature in features {
                let shows = [feature.archive?.show, feature.stills?.show].compactMap { $0 }
                    + (feature.didYouKnow?.facts.map(\.show) ?? []) + (feature.countdown?.items ?? [])
                for show in shows {
                    pictures += [(show.backdrop, DecodeSlot.card), (show.backdrop, .hero), (show.logo, .logo)]
                }
                pictures += (feature.binge?.choices ?? []).map { ($0.show.poster, DecodeSlot.poster) }
                if let stills = feature.stills {
                    pictures.append((stills.season.poster, .poster))
                    pictures += stills.stills.map { ($0.image, DecodeSlot.still) }
                }
            }
            await SnapshotArtwork.load(pictures)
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
