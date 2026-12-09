import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings through the shell's own host (`SettingsForms` in
    /// `DuoOverlayHost`), in a window of each Duo pose: closed the card,
    /// held tall the sheet, open wide the full-width card with its sidebar.
    /// Writes `settings-<state>-<pose>.png` to `SNAPSHOT_DIR`; the skeleton's
    /// parity with the loaded list gates every run.
    @MainActor
    struct SettingsSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private enum State: String, CaseIterable {
            case list, yourData = "your-data", signedOut = "signed-out", loading
        }

        @Test(.enabled(if: folder != nil))
        func settingsInEveryPose() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            for pose in SnapshotWindow.all {
                for state in State.allCases {
                    let window = try SnapshotWindow.show(try await Self.host(state, pose: pose), in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(1500))
                    let image = SnapshotWindow.draw(window)
                    #expect(image.size == pose.size)
                    try #require(image.pngData()).write(to: folder.appending(path: "settings-\(state.rawValue)-\(pose.name).png"))
                }
            }
        }

        /// Before the member and their profile land, the hero and the rows
        /// hold the loaded list's boxes: nothing moves when they arrive.
        @Test(arguments: ["closed", "tall", "wide"])
        func theSkeletonHoldsTheListsBoxes(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let loaded = try await FrameParity.frames(of: try await Self.host(.list, pose: pose), in: pose)
            let loading = try await FrameParity.frames(of: try await Self.host(.loading, pose: pose), in: pose)
            for key in ["settings-hero", "settings-rows"] {
                let real = try #require(loaded[key], "\(poseName): the list drew no \(key)")
                let ghost = try #require(loading[key], "\(poseName): the skeleton drew no \(key)")
                for (edge, a, b) in [("x", real.minX, ghost.minX), ("y", real.minY, ghost.minY), ("width", real.width, ghost.width), ("height", real.height, ghost.height)] {
                    #expect(abs(a - b) <= FrameParity.tolerance, "\(poseName) \(key) \(edge): \(b) loading, \(a) loaded")
                }
            }
        }

        // MARK: - Host

        private static func host(_ state: State, pose: SnapshotWindow.Pose) async throws -> some View {
            let model: AppModel = switch state {
            case .signedOut: DemoServices.model(.signedOut)
            case .loading: DemoServices.model(.signedIn, latency: .seconds(600))
            case .list, .yourData: DemoServices.model(.signedIn)
            }
            if state == .list || state == .yourData {
                await model.refresh()
                _ = try? await model.load(.profileOverview(username: try #require(model.me?.username)))
            }
            var navigation = SettingsNavigation()
            if state == .yourData { navigation.open(.yourData) }
            return Host(navigation: navigation, bar: pose.bar).environment(model)
        }

        private struct Host: View {
            @SwiftUI.State var navigation: SettingsNavigation
            let bar: CGFloat
            @SwiftUI.State private var presenter = OverlayPresenter<ShellSheet>()

            var body: some View {
                let forms = SettingsForms(navigation: $navigation, trailingBarInset: bar, onClose: { presenter.close() })
                Color(.ground)
                    .ignoresSafeArea()
                    .duoOverlays(presenter, trailingBarInset: bar) { _ in
                        forms.sheet()
                    } cardHeader: { _ in
                        EmptyView()
                    } cardBody: { _, _ in
                        forms.cardBody()
                    } cardFill: { _, _ in
                        forms.cardFill()
                    } panels: { target in
                        forms.panel(isOpen: target == .settings)
                    }
                    .task {
                        // After the host has read the window's pose.
                        await Task.yield()
                        presenter.open(.settings)
                    }
            }
        }
    }
}
