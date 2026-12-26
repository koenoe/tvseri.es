import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Opening and closing the Duo never holds the app up, on any screen
    /// (owner, 24 Dec: "never any freezes or weirdness"). `LibraryFoldTests`
    /// covers your Library's pages, `WelcomeFoldTests` the welcome.
    @MainActor
    struct FoldEveryScreenTests {
        enum Screen: String, CaseIterable, CustomTestStringConvertible {
            case home, discover, landing, series, person, connectedApps, notifications

            var testDescription: String { rawValue }

            @MainActor @ViewBuilder var root: some View {
                switch self {
                case .home: HomeRoot()
                case .discover: DiscoverRoot()
                case .landing: NavigationStack { LandingScreen(kind: .decade, slug: "2010s") }
                case .series: NavigationStack { SeriesScreen(id: 136_315) }
                case .person: NavigationStack { PersonScreen(route: PersonRoute(id: 17_419, name: "Sylvester Stallone")) }
                case .connectedApps: SettingsHost(navigation: Self.settings(.connectedApps))
                case .notifications: SettingsHost(navigation: Self.settings(.notifications))
                }
            }

            @MainActor private static func settings(_ section: SettingsSection) -> SettingsNavigation {
                var navigation = SettingsNavigation()
                navigation.open(section)
                return navigation
            }
        }

        /// Opened upright, opened on its side, and turned while open.
        private static let paths: [[SnapshotWindow.Pose]] = [
            [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.closed],
            [SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.closed],
            [SnapshotWindow.tall, SnapshotWindow.wide, SnapshotWindow.tall],
        ]

        /// The size class and the window's size change together inside the
        /// scene's animation, as on the device. Bounded as `LibraryFoldTests`.
        @Test(arguments: Screen.allCases)
        func aFoldNeverHoldsTheAppUp(_ screen: Screen) async throws {
            for path in Self.paths {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let window = try SnapshotWindow.show(screen.root.environment(model), in: path[0])
                defer { window.isHidden = true }
                window.rootViewController?.traitOverrides.horizontalSizeClass = Self.sizeClass(path[0])
                try await Task.sleep(for: .seconds(1))
                _ = await SnapshotWindow.settle()

                for (from, to) in zip(path, path.dropFirst()) {
                    let label = "\(screen) \(from.name)→\(to.name)"
                    let watch = MainThreadWatch(label)
                    UIView.animate(withDuration: 0.35) {
                        window.rootViewController?.traitOverrides.horizontalSizeClass = Self.sizeClass(to)
                        window.frame = CGRect(origin: .zero, size: to.size)
                        window.layoutIfNeeded()
                    }
                    try await Task.sleep(for: .seconds(1))
                    let stall = watch.stop()
                    Measures.record("FOLD \(label): longest stall \(stall.ms) ms")
                    #expect(stall < .seconds(1), "\(label): the main thread stalled \(stall.ms) ms")
                }
            }
        }

        /// The outer display is compact; open, the Duo is regular.
        private static func sizeClass(_ pose: SnapshotWindow.Pose) -> UIUserInterfaceSizeClass {
            pose.name == SnapshotWindow.closed.name ? .compact : .regular
        }
    }
}
