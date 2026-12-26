import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings as a tab has it (`SettingsHost`), in a window of each Duo
    /// pose: closed and held tall one column, open wide with its sidebar.
    /// Writes `settings-<state>-<pose>.png` to `SNAPSHOT_DIR`; the skeleton's
    /// parity with the loaded list gates every run.
    @MainActor
    struct SettingsSnapshotTests {
        private enum State: String, CaseIterable {
            case list, profile, passkeys, services, notifications, yourData = "your-data", signedOut = "signed-out", loading
            /// The member has loaded; the page's own answer hasn't.
            case passkeysLoading = "passkeys-loading", servicesLoading = "services-loading", yourDataLoading = "your-data-loading", notificationsLoading = "notifications-loading"
            /// iOS hasn't asked yet, or was told no
            case notificationsUnasked = "notifications-unasked", notificationsDenied = "notifications-denied"

            var section: SettingsSection? {
                switch self {
                case .profile: .profile
                case .passkeys, .passkeysLoading: .passkeys
                case .services, .servicesLoading: .services
                case .notifications, .notificationsLoading, .notificationsUnasked, .notificationsDenied: .notifications
                case .yourData, .yourDataLoading: .yourData
                case .list, .signedOut, .loading: nil
                }
            }
        }

        @Test(.enabled(if: SnapshotPNG.folder != nil))
        func settingsInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                for state in State.allCases {
                    let window = try SnapshotWindow.show(try await Self.host(state, pose: pose), in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(1500))
                    let image = SnapshotWindow.draw(window)
                    #expect(image.size == pose.size)
                    SnapshotPNG.save(image, as: "settings-\(state.rawValue)-\(pose.name)")
                }
            }
        }

        private nonisolated static let skeletons: [(loaded: State, loading: State, key: String)] = [
            // Before the member lands, the list.
            (.list, .loading, "settings-rows"),
            // A page before its own answer: the passkeys, the region card,
            // Notifications' rows and Your data's numbers.
            (.passkeys, .passkeysLoading, "settings-passkeys"),
            (.services, .servicesLoading, "settings-region"),
            (.notifications, .notificationsLoading, "settings-notifications"),
            (.yourData, .yourDataLoading, "settings-stats"),
        ]

        /// A skeleton holds the loaded page's boxes: nothing moves when the
        /// answer arrives.
        @Test(arguments: SnapshotWindow.all)
        func theSkeletonsHoldTheirBoxes(_ pose: SnapshotWindow.Pose) async throws {
            for (loadedState, loadingState, key) in Self.skeletons {
                let loaded = try await FrameParity.frames(of: try await Self.host(loadedState, pose: pose), in: pose)
                let loading = try await FrameParity.frames(of: try await Self.host(loadingState, pose: pose), in: pose)
                let misses = FrameParity.misses(loading: loading, loaded: loaded, keys: [key], y: [key])
                #expect(misses.isEmpty, "\(pose.name) \(misses.joined(separator: "; "))")
            }
        }

        // MARK: - Host

        private static func host(_ state: State, pose: SnapshotWindow.Pose) async throws -> some View {
            let model: AppModel = switch state {
            case .signedOut: DemoServices.model(.signedOut)
            case .loading: DemoServices.model(.signedIn, latency: .seconds(600))
            case .passkeysLoading: DemoServices.model(.signedIn, hanging: ["/api/app/me/passkeys"])
            case .servicesLoading: DemoServices.model(.signedIn, hanging: ["/api/app/me/watch-providers"])
            case .yourDataLoading: DemoServices.model(.signedIn, hanging: ["/api/app/me/counts"])
            case .notificationsLoading: DemoServices.model(.signedIn, hanging: ["/api/app/me/notifications"])
            case .notificationsUnasked: DemoServices.model(.signedIn, push: DemoPush(.unasked))
            case .notificationsDenied: DemoServices.model(.signedIn, push: DemoPush(.denied))
            case .list, .profile, .passkeys, .services, .notifications, .yourData: DemoServices.model(.signedIn)
            }
            if state != .signedOut, state != .loading {
                await model.refresh()
                _ = try? await model.load(.profileOverview(username: try #require(model.me?.username)))
            }
            var navigation = SettingsNavigation()
            if let section = state.section { navigation.open(section) }
            return SettingsHost(navigation: navigation).environment(model)
        }
    }
}
