import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Where sign-in starts (DESIGN.md, Sign in; board A2): the scene's
    /// Apple button at Keep browsing's size with the line under them, the
    /// other ways in the shell's sheet or card (open wide the line's
    /// popover), and the no-scene prompt every other entry point opens:
    /// Apple, then every other way as a row, fitted to them in every pose.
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
                    #expect(await SnapshotWindow.frames(until: { overlays.activeTarget == .otherWays }, limit: 120), "\(pose.name): no sheet")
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

        /// The no-scene prompt (15 Dec, both bugs in BUG-INVENTORY): one
        /// surface fitted to Apple and every other way as a row, no line and
        /// no popover. Open wide it was a half-screen inspector with Apple
        /// at its top and the line's popover clipped over it; held tall a
        /// sheet far taller than its content.
        @Test(arguments: ["wide", "tall", "closed", "iphone"])
        func theNoScenePromptIsOneFittedSurfaceListingEveryWay(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let (window, overlays) = try await show(pose, tab: .home)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(20)
            SnapshotFrames.frames = [:]
            overlays.open(.signIn)
            try await expectFittedPrompt(in: window, pose: pose)
            try save(window, "no-scene-\(pose.name)")
        }

        /// Held tall and on an iPhone the no-scene prompt rises once at its
        /// final height: every height the presented sheet shows on screen
        /// (its presentation layer, so a detent changed mid-rise shows as
        /// the animation the eye sees), from its first frame, is its settled
        /// one within a point (16 Dec: it rose 33 pt too tall, then shrank).
        /// Held tall through the shell; on an iPhone (its window is the
        /// closed pose's, where the shell shows the card) the sheet itself.
        @Test(arguments: ["tall", "iphone"])
        func theNoScenePromptRisesAtItsFinalHeight(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            // Held tall is the Duo's: another iPhone's simulator never shows
            // the shell held tall (its window is the closed pose's).
            let model = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"]
            if pose.name == "tall", let model, model != Self.duoModel { return }
            let window: UIWindow
            if pose.name == "tall" {
                let (shell, overlays) = try await show(pose, tab: .home)
                window = shell
                await SnapshotWindow.frames(20)
                overlays.open(.signIn)
            } else {
                let root = Color.black
                    .sheet(isPresented: .constant(true)) { SignInSheet(overlay: .signIn) {} }
                    .environment(DemoServices.model(.signedOut))
                let insets = UIEdgeInsets(top: Self.tops[pose.name] ?? 0, left: 0, bottom: 0, right: 0)
                window = try SnapshotWindow.show(root, in: pose, systemInsets: insets)
            }
            defer { window.isHidden = true }
            let shown = await SnapshotWindow.frames(until: { Self.shownSheetHeight(in: window) != nil }, limit: 600)
            try #require(shown, "\(pose.name): the sheet never showed")
            var heights: [CGFloat] = []
            await SnapshotWindow.frames(untilStill: {
                let height = Self.shownSheetHeight(in: window) ?? 0
                heights.append(height)
                return height
            }, quiet: 60)
            let first = try #require(heights.first), last = try #require(heights.last)
            print("SIGNIN-RISE \(pose.name): first \(first), final \(last), every height \(Set(heights.map { ($0 * 2).rounded() / 2 }).sorted())")
            #expect(abs(first - last) <= 1, "\(pose.name): the sheet rose \(first) tall and settled at \(last)")
            #expect(heights.allSatisfy { abs($0 - last) <= 1 }, "\(pose.name): the sheet showed \(Set(heights).sorted()) on its way to \(last)")
        }

        /// The iPhone Duo simulator's model.
        private static let duoModel = "iPhone19,4"

        /// The presented sheet's height on screen, in-flight animation
        /// included, once it's in the window.
        private static func shownSheetHeight(in window: UIWindow) -> CGFloat? {
            guard let view = presented(in: window)?.viewIfLoaded, view.window != nil else { return nil }
            return (view.layer.presentation() ?? view.layer).bounds.height
        }

        /// A tab tap, the tab on show's too, closes the prompt and Search
        /// (owner, 12 Dec: with a card open, a tap on Home left it open over
        /// Home).
        @Test(arguments: ["wide", "tall", "closed"], ["Home", "Discover"])
        func aTabTapClosesThePrompt(_ poseName: String, _ tab: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let (window, overlays) = try await show(pose, tab: .home)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { ShellTabs.controller(in: window) != nil }, limit: 300)
            await SnapshotWindow.settle()
            overlays.open(.signIn)
            await SnapshotWindow.frames(30)
            try #require(overlays.activeTarget == .signIn, "\(pose.name): didn't open")
            ShellTabs.select(tab, in: window)
            #expect(await SnapshotWindow.frames(until: { overlays.activeTarget == nil }, limit: 120), "\(pose.name): still up after a tap on \(tab)")
        }

        /// A mark asked for while signed out (a series page's Favourite)
        /// opens that same fitted prompt, open wide (Bug 1's pose) and closed.
        @Test(arguments: ["wide", "closed"])
        func aSignedOutMarkOpensTheFittedPrompt(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let (window, overlays) = try await show(pose, tab: .home, openSeries: Self.theBear)
            defer { window.isHidden = true }
            let favourite = String(localized: .favourite)
            let found = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: favourite, in: window) != nil }, limit: 900)
            try #require(found, "\(pose.name): the series page drew no Favourite")
            await SnapshotWindow.frames(30)
            SnapshotFrames.frames = [:]
            #expect(AccessibilityTree.element(labelled: favourite, in: window)?.accessibilityActivate() == true, "\(pose.name): Favourite didn't take the press")
            #expect(
                await SnapshotWindow.frames(until: { overlays.activeTarget == .signIn }, limit: 240),
                "\(pose.name): Favourite opened \(String(describing: overlays.activeTarget))"
            )
            try await expectFittedPrompt(in: window, pose: pose)
            try save(window, "no-scene-from-favourite-\(pose.name)")
        }

        /// Settings' Sign in row opens the card over it.
        @Test func settingsSignInOpensTheCard() async throws {
            for pose in SnapshotWindow.all {
                let (window, overlays) = try await show(pose, library: .withSettings(SettingsPlace()))
                defer { window.isHidden = true }
                let found = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Sign in", in: window) != nil }, limit: 240)
                #expect(found, "\(pose.name): Settings drew no Sign in row")
                AccessibilityTree.element(labelled: "Sign in", in: window)?.accessibilityActivate()
                #expect(
                    await SnapshotWindow.frames(until: { overlays.activeTarget == .signIn }, limit: 240),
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

        private static let theBear = 136_315
        /// The demo config's other ways, in its order (`SignInConfigTests`).
        private static let otherWays = ["passkey", "google", "code"]
        /// Under the last row: the body's own bottom padding.
        private static let bodyBottom = Spacing.s24

        /// The open prompt: Apple, then every other way as a row in the
        /// config's order, all inside one surface that ends a body padding
        /// under the last row (within 1 pt) and starts at its header, with
        /// no line, no popover and nothing presented over it. Open wide the
        /// surface is a card centred in the window, not a pane.
        private func expectFittedPrompt(in window: UIWindow, pose: SnapshotWindow.Pose) async throws {
            let rowNames = Self.otherWays.map { "sign-in-way-\($0)" }
            let frames = try await settled(["sign-in-apple"] + rowNames, in: window, pose: pose)
            let apple = frames[0], rows = Array(frames.dropFirst())
            let surface = try #require(surfaceFrame(in: window), "\(pose.name): no surface on screen")
            let last = try #require(rows.last)

            #expect(apple.maxY <= rows[0].minY, "\(pose.name): Apple \(apple) not above the first way \(rows[0])")
            for (upper, lower) in zip(rows, rows.dropFirst()) {
                #expect(upper.maxY <= lower.minY + 0.5, "\(pose.name): a way \(upper) not above the next \(lower)")
            }
            for frame in frames {
                #expect(surface.insetBy(dx: -0.5, dy: -0.5).contains(frame), "\(pose.name): \(frame) not inside the surface \(surface)")
                #expect(window.bounds.contains(frame), "\(pose.name): \(frame) runs out of the window")
            }
            let below = surface.maxY - surfaceBottomInset(in: window) - last.maxY
            print("SIGNIN-FIT \(pose.name): surface \(surface), Apple \(apple), last row \(last), under the last row \(below), bottom inset \(surfaceBottomInset(in: window))")
            #expect(abs(below - Self.bodyBottom) <= 1, "\(pose.name): \(below) pt under the last way, not \(Self.bodyBottom): the surface isn't fitted")
            #expect(apple.minY - surface.minY <= 100, "\(pose.name): \(apple.minY - surface.minY) pt above Apple: more than a header")
            if pose.name == "wide" {
                #expect(abs(surface.midX - window.bounds.midX) <= 1, "\(pose.name): the card \(surface) isn't centred across \(window.bounds)")
                #expect(abs(surface.midY - window.bounds.midY) <= 24, "\(pose.name): the card \(surface) isn't centred in \(window.bounds)")
                #expect(surface.width < window.bounds.width / 2, "\(pose.name): the card \(surface) is a pane, not a card")
            }

            #expect(AccessibilityTree.element(labelled: "Other ways to sign in", in: window) == nil, "\(pose.name): the line is still there")
            #expect(!presentsPopover(in: window), "\(pose.name): a popover is up")
            #expect(AccessibilityTree.element(labelled: "Sign in", in: window) != nil, "\(pose.name): no Sign in title")
        }

        /// The prompt's surface: held tall and on an iPhone the presented
        /// sheet's view, closed the bottom card, open wide the card.
        private func surfaceFrame(in window: UIWindow) -> CGRect? {
            if let sheet = Self.presented(in: window)?.viewIfLoaded, sheet.window != nil {
                return sheet.convert(sheet.bounds, to: window)
            }
            guard (SnapshotFrames.mounted["overlay-surface"] ?? 0) > 0 else { return nil }
            return SnapshotFrames.frames["overlay-surface"]
        }

        /// A sheet's content stops at its bottom safe area.
        private func surfaceBottomInset(in window: UIWindow) -> CGFloat {
            guard let sheet = Self.presented(in: window)?.viewIfLoaded, sheet.window != nil else { return 0 }
            return sheet.safeAreaInsets.bottom
        }

        private func presentsPopover(in window: UIWindow) -> Bool {
            var next = window.rootViewController?.presentedViewController
            while let controller = next {
                if controller.modalPresentationStyle == .popover { return true }
                next = controller.presentedViewController
            }
            return false
        }

        private static func presented(in window: UIWindow) -> UIViewController? {
            var top = window.rootViewController?.presentedViewController
            while let next = top?.presentedViewController { top = next }
            return top
        }

        private func show(_ pose: SnapshotWindow.Pose, tab: AppTab = .library, library: LibraryNavigation = LibraryNavigation(), openSeries: Int? = nil) async throws -> (UIWindow, OverlayPresenter<SignInOverlay>) {
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            AccessibilityTree.enable()
            let overlays = OverlayPresenter<SignInOverlay>()
            let root = ShellView(initialTab: tab, library: library, overlays: overlays)
                .environment(DemoServices.model(.signedOut))
                .environment(\.launchOptions, LaunchOptions(openSeries: openSeries))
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
