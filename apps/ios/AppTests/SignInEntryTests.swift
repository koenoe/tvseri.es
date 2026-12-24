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
        /// Stacked on the closed display and an upright iPhone, side by side
        /// held tall and open wide; Apple exactly Keep browsing's height; the
        /// line under them; all of it inside the window.
        @Test func theScenesAppleButtonIsKeepBrowsingsSizeInEveryPose() async throws {
            for pose in SnapshotWindow.all + [SnapshotWindow.iPhone] {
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
                SnapshotPNG.save(window, as: "a2-scene-\(pose.name)")
            }
        }

        /// The line opens every way but Apple, in the server's order: the
        /// shell's sheet or card, open wide the line's own popover.
        @Test func theLineOpensEveryOtherWayAndNeverApple() async throws {
            for pose in SnapshotWindow.all + [SnapshotWindow.iPhone] {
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
                SnapshotPNG.save(window, as: "a2-other-ways-\(pose.name)")
            }
        }

        /// The no-scene prompt (15 Dec, both bugs in BUG-INVENTORY): one
        /// surface fitted to Apple and every other way as a row, no line and
        /// no popover. Open wide it was a half-screen inspector with Apple
        /// at its top and the line's popover clipped over it; held tall a
        /// sheet far taller than its content.
        @Test(arguments: [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed, SnapshotWindow.iPhone])
        func theNoScenePromptIsOneFittedSurfaceListingEveryWay(_ pose: SnapshotWindow.Pose) async throws {
            let (window, overlays) = try await show(pose, tab: .home)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(20)
            SnapshotFrames.frames = [:]
            overlays.open(.signIn)
            try await expectFittedPrompt(in: window, pose: pose)
            SnapshotPNG.save(window, as: "a2-no-scene-\(pose.name)")
        }

        /// Held tall and on an iPhone the no-scene prompt rises once at its
        /// final height: every height the presented sheet shows on screen
        /// (its presentation layer, so a detent changed mid-rise shows as
        /// the animation the eye sees), from its first frame, is its settled
        /// one within a point (16 Dec: it rose 33 pt too tall, then shrank).
        /// Held tall through the shell, which another iPhone's simulator
        /// never shows held tall (its window is the closed pose's).
        @Test(.enabled(if: ["iPhone19,4", nil].contains(ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"]), "The shell stands held tall on the Duo only"))
        func heldTallTheNoScenePromptRisesAtItsFinalHeight() async throws {
            let (window, overlays) = try await show(SnapshotWindow.tall, tab: .home)
            await SnapshotWindow.frames(20)
            overlays.open(.signIn)
            try await expectOneRise(in: window, pose: SnapshotWindow.tall)
        }

        /// On an iPhone the sheet itself: in this window's size the shell
        /// shows the card.
        @Test func onAnIPhoneTheNoScenePromptRisesAtItsFinalHeight() async throws {
            let root = Color.black
                .sheet(isPresented: .constant(true)) { SignInSheet(overlay: .signIn) {} }
                .environment(DemoServices.model(.signedOut))
            let pose = SnapshotWindow.iPhone
            try await expectOneRise(in: SnapshotWindow.show(root, in: pose, systemInsets: pose.systemInsets), pose: pose)
        }

        private func expectOneRise(in window: UIWindow, pose: SnapshotWindow.Pose) async throws {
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
            #expect(abs(first - last) <= 1, "\(pose.name): the sheet rose \(first) tall and settled at \(last)")
            #expect(heights.allSatisfy { abs($0 - last) <= 1 }, "\(pose.name): the sheet showed \(Set(heights).sorted()) on its way to \(last)")
        }

        /// The presented sheet's height on screen, in-flight animation
        /// included, once it's in the window.
        private static func shownSheetHeight(in window: UIWindow) -> CGFloat? {
            guard let view = SnapshotWindow.presentedView(in: window) else { return nil }
            return (view.layer.presentation() ?? view.layer).bounds.height
        }

        /// A tab tap, the tab on show's too, closes the prompt and Search
        /// (owner, 12 Dec: with a card open, a tap on Home left it open over
        /// Home).
        @Test(arguments: SnapshotWindow.all, ["Home", "Discover"])
        func aTabTapClosesThePrompt(_ pose: SnapshotWindow.Pose, _ tab: String) async throws {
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
        @Test(arguments: [SnapshotWindow.wide, SnapshotWindow.closed])
        func aSignedOutMarkOpensTheFittedPrompt(_ pose: SnapshotWindow.Pose) async throws {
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
            SnapshotPNG.save(window, as: "a2-no-scene-from-favourite-\(pose.name)")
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
            if let sheet = SnapshotWindow.presentedView(in: window) {
                return sheet.convert(sheet.bounds, to: window)
            }
            guard (SnapshotFrames.mounted["overlay-surface"] ?? 0) > 0 else { return nil }
            return SnapshotFrames.frames["overlay-surface"]
        }

        /// A sheet's content stops at its bottom safe area.
        private func surfaceBottomInset(in window: UIWindow) -> CGFloat {
            SnapshotWindow.presentedView(in: window)?.safeAreaInsets.bottom ?? 0
        }

        private func presentsPopover(in window: UIWindow) -> Bool {
            var next = window.rootViewController?.presentedViewController
            while let controller = next {
                if controller.modalPresentationStyle == .popover { return true }
                next = controller.presentedViewController
            }
            return false
        }

        private func show(_ pose: SnapshotWindow.Pose, tab: AppTab = .library, library: LibraryNavigation = LibraryNavigation(), openSeries: Int? = nil) async throws -> (UIWindow, OverlayPresenter<SignInOverlay>) {
            SnapshotFrames.clearMounted()
            AccessibilityTree.enable()
            let overlays = OverlayPresenter<SignInOverlay>()
            let root = ShellView(initialTab: tab, library: library, overlays: overlays)
                .environment(DemoServices.model(.signedOut))
                .environment(\.launchOptions, LaunchOptions(openSeries: openSeries))
            return (try SnapshotWindow.show(root, in: pose, systemInsets: pose.systemInsets), overlays)
        }

        /// The named frames once they're drawn and still.
        private func settled(_ names: [String], in window: UIWindow, pose: SnapshotWindow.Pose) async throws -> [CGRect] {
            let found = await SnapshotWindow.frames(until: { names.allSatisfy { SnapshotFrames.frames[$0] != nil } }, limit: 600)
            #expect(found, "\(pose.name): never drew \(names.filter { SnapshotFrames.frames[$0] == nil })")
            await SnapshotWindow.frames(untilStill: { names.map { SnapshotFrames.frames[$0] } })
            await SnapshotWindow.frames(10)
            return try names.map { try #require(SnapshotFrames.frames[$0], "\(pose.name): no \($0)") }
        }
    }
}
