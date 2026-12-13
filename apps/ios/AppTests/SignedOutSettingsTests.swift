import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Signed out, Settings is reachable (ACTION-AUDIT SH7): the signed-out
    /// Library screen's bar has Settings, its one item, in every pose.
    @MainActor
    struct SignedOutSettingsTests {
        @Test func theSignedOutScreenHasSettingsOnItsBar() async throws {
            let signIn = AppScenes.bundledFallback.signIn
            let scene = try #require(signIn.scenes.first)
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedOut)
                let root = NavigationStack {
                    SignedOutScreen(signIn: signIn, scene: scene)
                }
                .environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Settings", in: window) == true }, limit: 60), "\(pose.name): \(ToolbarItems.describe(window))")
                #expect(ToolbarItems.shown(in: window).count == 1, "\(pose.name): \(ToolbarItems.describe(window))")
            }
        }

        /// An iPhone other than the Duo: its status bar across the top.
        private static let iPhone = SnapshotWindow.Pose(name: "iphone", size: CGSize(width: 402, height: 874), bar: 0)

        /// In the real shell the gear is the system bar's item, never the
        /// page's (ios-actions-toolbar-only): in the Duo's vertical bar it
        /// shares the tabs' column, in a horizontal bar it sits along the top.
        /// The system lays its bar out for the simulator's own screen, not a
        /// test window of another size, so this checks the gear against the
        /// tabs rather than against the window's edges. Writes
        /// `signed-out-shell-<pose>.png` to `SNAPSHOT_DIR`.
        @Test func theGearSitsInTheShellsBarInEveryPose() async throws {
            let tops: [String: CGFloat] = ["tall": 84, "iphone": 62]
            for pose in SnapshotWindow.all + [Self.iPhone] {
                let model = DemoServices.model(.signedOut)
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                AccessibilityTree.enable()
                let insets = UIEdgeInsets(top: tops[pose.name] ?? 0, left: 0, bottom: 0, right: 0)
                let window = try SnapshotWindow.show(
                    ShellView(initialTab: .library, library: LibraryNavigation()).environment(model),
                    in: pose,
                    systemInsets: insets
                )
                defer { window.isHidden = true }
                let found = await SnapshotWindow.frames(until: {
                    SnapshotFrames.frames["sign-in-apple"] != nil
                        && AccessibilityTree.element(labelled: "Settings", in: window) != nil
                        && AccessibilityTree.element(labelled: "Home", in: window) != nil
                }, limit: 600)
                #expect(found, "\(pose.name): no ways in or no Settings")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["sign-in-apple"] })
                await SnapshotWindow.frames(10)
                let gear = try #require(AccessibilityTree.element(labelled: "Settings", in: window).map { AccessibilityTree.frame(of: $0, in: window) })
                let home = try #require(AccessibilityTree.element(labelled: "Home", in: window).map { AccessibilityTree.frame(of: $0, in: window) })
                let ways = try ["sign-in-apple", "sign-in-google", "sign-in-email"].map { name in
                    try #require(SnapshotFrames.frames[name], "\(pose.name): no \(name)")
                }

                let top = window.rootViewController?.view.safeAreaInsets.top ?? 0
                let inVerticalBar = abs(gear.midX - home.midX) < 1 && gear.maxY <= home.minY
                let inTopBar = gear.maxY <= top + 60
                #expect(inVerticalBar || inTopBar, "\(pose.name): Settings at \(gear), the Home tab at \(home): not in the system's bar")
                #expect(ways.allSatisfy { !$0.intersects(gear) }, "\(pose.name): Settings over the ways in")

                if let folderPath = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    let folder = URL(filePath: folderPath)
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "signed-out-shell-\(pose.name).png"))
                }
            }
        }
    }
}
