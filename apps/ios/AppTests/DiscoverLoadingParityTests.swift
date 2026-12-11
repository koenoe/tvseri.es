import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Discover's and its landings' loading pages against the loaded ones on
    /// the demo stack, per pose: every block within 0.5 pt, so nothing moves
    /// when the answer lands.
    @MainActor
    @Suite struct DiscoverLoadingParityTests {
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]
        /// Discover's bar: half a point (the app's 2 elsewhere).
        private static let tolerance: CGFloat = 0.5

        /// The hub: its name and its eight sections, each where its ghost
        /// was (the placeholder line wraps as the answer's does in every pose).
        @Test(arguments: ["closed", "tall", "wide"])
        func discoversBlocksLandWhereTheirGhostsWere(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let loaded = try await FrameParity.frames(of: Self.discover(.signedOut), in: pose)
            let loading = try await FrameParity.frames(of: Self.discover(.loading), in: pose, prefix: "placeholder-")
            let keys = ["discover-title", "duration", "favourites", "go-deeper", "decade", "where", "network", "essentials", "theme", "genre"]
            let misses = FrameParity.misses(loading: loading, loaded: loaded, keys: keys, y: Set(keys), tolerance: Self.tolerance)
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// A landing's sections, in order: each the width and height of its
        /// ghost. Where the hero carries words of the answer's length (a
        /// line, chips, facts: genre, network, theme, duration) its height
        /// is theirs, so only the hero's y is held there; the other heroes
        /// are a crumb, a name and one meta row, so every block's y is held.
        /// A grid's height is its count's. Laid out 2400 tall, so a grid's
        /// every row is drawn: below the window a lazy grid's rows are its
        /// estimate, not laid out (closed, the 2-across grid's last row).
        @Test(arguments: LandingKind.allCases.filter { $0 != .unknown })
        func everyLandingsBlocksLandWhereTheirGhostsWere(_ kind: LandingKind) async throws {
            let fixedHero = [LandingKind.country, .decade, .language].contains(kind)
            for pose in Self.poses {
                let loaded = try await FrameParity.frames(of: Self.landing(kind, .signedOut), in: pose, height: 2400)
                let loading = try await FrameParity.frames(of: Self.landing(kind, .loading), in: pose, height: 2400, prefix: "placeholder-")
                let keys = loaded.keys.sorted()
                let unsized = Set(keys.filter { (!fixedHero && ($0 == "landing-hero" || $0 == "lead-hero")) || $0.hasSuffix("-grid") })
                let y: Set<String> = fixedHero ? Set(keys) : ["landing-hero"]
                let misses = FrameParity.misses(loading: loading, loaded: loaded, keys: keys, y: y, unsizedHeight: unsized, tolerance: Self.tolerance)
                #expect(keys.contains("landing-end"), "\(kind) \(pose.name): no end card")
                #expect(misses.isEmpty, "\(kind) \(pose.name): \(misses.joined(separator: "; "))")
            }
        }

        private static func discover(_ mode: DemoServices.Mode) -> some View {
            DiscoverRoot().environment(DemoServices.model(mode))
        }

        private static func landing(_ kind: LandingKind, _ mode: DemoServices.Mode) -> some View {
            NavigationStack {
                LandingScreen(kind: kind, slug: DemoDiscoverData.slug(kind))
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(DemoServices.model(mode))
        }
    }
}
