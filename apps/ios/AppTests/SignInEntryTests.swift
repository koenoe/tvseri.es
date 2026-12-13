import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Where sign-in starts (DESIGN.md, Sign in; board A2): the scene's
    /// Apple button at Keep browsing's size with the line under them, the
    /// other ways in the shell's sheet or card (open wide the line's
    /// popover), and the no-scene card that every other entry point opens.
    /// With `SNAPSHOT_DIR` set each test writes its shots there.
    @MainActor
    struct SignInEntryTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// An iPhone other than the Duo: its status bar across the top.
        private static let iPhone = SnapshotWindow.Pose(name: "iphone", size: CGSize(width: 402, height: 874), bar: 0)
        private static let poses = SnapshotWindow.all + [iPhone]
        private static let tops: [String: CGFloat] = ["tall": 84, "iphone": 62]

        /// Stacked on the closed display and an upright iPhone, side by side
        /// held tall and open wide; Apple exactly Keep browsing's height; the
        /// line under them; all of it inside the window.
        @Test func theScenesAppleButtonIsKeepBrowsingsSizeInEveryPose() async throws {
            for pose in Self.poses {
                let (window, _) = try await show(pose)
                defer { window.isHidden = true }
                let frames = try await settled(["sign-in-apple", "keep-browsing", "sign-in-line"], in: window, pose: pose)
                let apple = frames[0], keep = frames[1], line = frames[2]

                #expect(abs(apple.height - keep.height) < 0.5, "\(pose.name): Apple \(apple.height) tall, Keep browsing \(keep.height)")
                if pose.name == "closed" || pose.name == "iphone" {
                    #expect(apple.maxY <= keep.minY + 0.5, "\(pose.name): Apple \(apple) not above Keep browsing \(keep)")
                    #expect(abs(apple.width - keep.width) < 0.5, "\(pose.name): Apple \(apple.width) wide, Keep browsing \(keep.width)")
                } else {
                    #expect(abs(apple.midY - keep.midY) < 0.5 && apple.maxX <= keep.minX, "\(pose.name): Apple \(apple) not beside Keep browsing \(keep)")
                }
                #expect(line.minY >= max(apple.maxY, keep.maxY), "\(pose.name): the line \(line) not under the pair")
                for (name, frame) in [("Apple", apple), ("Keep browsing", keep), ("the line", line)] {
                    #expect(window.bounds.contains(frame), "\(pose.name): \(name) at \(frame) runs out of the window")
                }
                try save(window, "scene-\(pose.name)")
            }
        }

        /// The line opens every way but Apple, in the server's order: the
        /// shell's sheet or card, open wide the line's own popover.
        @Test func theLineOpensEveryOtherWayAndNeverApple() async throws {
            for pose in Self.poses {
                let (window, overlays) = try await show(pose)
                defer { window.isHidden = true }
                _ = try await settled(["sign-in-line"], in: window, pose: pose)
                let line = try #require(AccessibilityTree.element(labelled: "Other ways to sign in", in: window), "\(pose.name): no line")
                #expect(line.accessibilityActivate(), "\(pose.name): the line didn't take the press")

                if pose.name != "wide" {
                    #expect(await SnapshotWindow.frames(until: { overlays.activeTarget == .signIn(.otherWays) }, limit: 120), "\(pose.name): no sheet")
                }
                let rows = try await settled(["sign-in-way-passkey", "sign-in-way-google", "sign-in-way-code"], in: window, pose: pose)
                #expect(rows[0].maxY <= rows[1].minY, "\(pose.name): the passkey \(rows[0]) not above Google \(rows[1])")
                #expect(rows[1].maxY <= rows[2].minY, "\(pose.name): Google \(rows[1]) not above email \(rows[2])")
                for row in rows {
                    #expect(window.bounds.contains(row), "\(pose.name): a row at \(row) runs out of the window")
                }
                #expect(AccessibilityTree.element(labelled: "Continue with Google", in: window) != nil, "\(pose.name): no Google row")
                #expect(AccessibilityTree.element(labelled: "Use a passkey", in: window) != nil, "\(pose.name): no passkey row")
                try save(window, "other-ways-\(pose.name)")
            }
        }

        /// The no-scene card: Apple, then the line, titled from the config.
        @Test func theNoSceneCardShowsAppleThenTheLineInEveryPose() async throws {
            for pose in Self.poses {
                let (window, overlays) = try await show(pose, tab: .home)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(20)
                SnapshotFrames.frames = [:]
                overlays.open(.signIn(.signIn))
                let frames = try await settled(["sign-in-apple", "sign-in-line"], in: window, pose: pose)
                #expect(frames[0].maxY <= frames[1].minY, "\(pose.name): Apple \(frames[0]) not above the line \(frames[1])")
                #expect(frames[0].height >= 44, "\(pose.name): Apple is \(frames[0].height) tall")
                #expect(AccessibilityTree.element(labelled: "Sign in", in: window) != nil, "\(pose.name): no Sign in title")
                try save(window, "sign-in-card-\(pose.name)")
            }
        }

        /// Settings' Sign in row opens the card, Settings going first.
        @Test func settingsSignInOpensTheCard() async throws {
            for pose in SnapshotWindow.all {
                let (window, overlays) = try await show(pose, tab: .home)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(20)
                overlays.open(.settings)
                let found = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Sign in", in: window) != nil }, limit: 240)
                #expect(found, "\(pose.name): Settings drew no Sign in row")
                AccessibilityTree.element(labelled: "Sign in", in: window)?.accessibilityActivate()
                #expect(
                    await SnapshotWindow.frames(until: { overlays.activeTarget == .signIn(.signIn) }, limit: 240),
                    "\(pose.name): the card never opened: \(String(describing: overlays.activeTarget))"
                )
            }
        }

        /// A write's toast asks to sign in through the screen it shows on.
        @Test func aToastsSignInAsksWhereItShows() async throws {
            var asked = 0
            let center = ToastCenter()
            let root = ToastOverlay(center: center)
                .environment(\.signInActions, SignInActions(ask: { asked += 1 }, openOtherWays: {}))
                .environment(DemoServices.model(.signedOut))
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            center.showSignIn()
            let found = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: MarkingCopy.signInLabel, in: window) != nil }, limit: 120)
            #expect(found, "the toast drew no Sign in")
            AccessibilityTree.element(labelled: MarkingCopy.signInLabel, in: window)?.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { asked == 1 }, limit: 60), "the toast's Sign in asked \(asked) times")
        }

        // MARK: Helpers

        private func show(_ pose: SnapshotWindow.Pose, tab: AppTab = .library) async throws -> (UIWindow, OverlayPresenter<ShellSheet>) {
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            AccessibilityTree.enable()
            let overlays = OverlayPresenter<ShellSheet>()
            let root = ShellView(initialTab: tab, library: LibraryNavigation(), overlays: overlays)
                .environment(DemoServices.model(.signedOut))
            let insets = UIEdgeInsets(top: Self.tops[pose.name] ?? 0, left: 0, bottom: 0, right: 0)
            return (try SnapshotWindow.show(root, in: pose, systemInsets: insets), overlays)
        }

        /// The named frames once they're drawn and still.
        private func settled(_ names: [String], in window: UIWindow, pose: SnapshotWindow.Pose) async throws -> [CGRect] {
            let found = await SnapshotWindow.frames(until: { names.allSatisfy { SnapshotFrames.frames[$0] != nil } }, limit: 600)
            #expect(found, "\(pose.name): never drew \(names.filter { SnapshotFrames.frames[$0] == nil })")
            await SnapshotWindow.frames(untilStill: { names.map { SnapshotFrames.frames[$0] } })
            await SnapshotWindow.frames(10)
            return try names.map { try #require(SnapshotFrames.frames[$0], "\(pose.name): no \($0)") }
        }

        private func save(_ window: UIWindow, _ name: String) throws {
            guard let folderPath = Self.snapshotDir else { return }
            let folder = URL(filePath: folderPath)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "a2-\(name).png"))
        }
    }
}
