import Artwork
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Today's feature cards for their board pairs: each kind the app draws
/// (`DemoFeatureData`, the contract fixtures with production's art) closed
/// (466), held tall (669) and open wide (951), on Home's ground. Writes
/// `feature-<kind>-<pose>-sim.png` to `SNAPSHOT_DIR`; skipped without it,
/// never gating a run.
@MainActor
@Suite(.serialized)
struct HomeFeatureSnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    private static let poses: [(name: String, width: CGFloat)] = [("closed", 466), ("tall", 669), ("wide", 951)]
    private static let kinds: [(name: String, kind: Home.Feature.Kind)] = [
        ("archive", .archive), ("did-you-know", .didYouKnow), ("stills", .stills), ("countdown", .countdown),
        ("binge", .binge),
    ]

    @Test(.enabled(if: folder != nil))
    func everyFeatureCard() async throws {
        let folder = URL(filePath: try #require(Self.folder))
        let features = Self.kinds.compactMap { entry in DemoFeatureData.feature(entry.kind).map { (entry.name, $0) } }
        #expect(features.count == Self.kinds.count)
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
                let image = try await render(card, size: CGSize(width: pose.width, height: height))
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
        let scale = UITraitCollection.current.displayScale
        let addresses = Set(pictures.compactMap { Picture.address($0.0, slot: $0.1, displayScale: scale) })
        await ArtworkCache.load(Array(addresses), timeout: .seconds(20))
    }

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
        // The window as drawn, as PoseSnapshotTests takes it.
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        return UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
    }
}
