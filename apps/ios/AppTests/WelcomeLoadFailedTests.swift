import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome when its own answer fails: a step of its own (the steps'
    /// ground, the top row with Set up later, the config's heading and line,
    /// Try again where Continue sits), never the in-page failed card. Try
    /// again draws the first load's skeleton in the same frame, so nothing
    /// moves from failed to loading to the step.
    @MainActor
    struct WelcomeLoadFailedTests {
        private static let welcomePath = "/api/app/welcome"
        /// The pieces that stay put from the first load's skeleton to the
        /// retry's: the row's Set up later, the step's head and the foot's
        /// primary.
        private static let held = ["welcome-top-later", "welcome-skeleton-head", "welcome-skeleton-primary"]

        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func theRetrysSkeletonIsTheFirstLoadsAndNothingMoves(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let gate = DemoGate([Self.welcomePath])
            let outages = DemoOutages([.welcome])
            let model = DemoServices.model(.signedIn, gates: [gate], outages: outages)
            await model.refresh()
            let words = model.config.welcome
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: .watching, model: model), onClose: {}).environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            // The first load, its answer held.
            let loading = await SnapshotWindow.frames(until: { Self.drawn(Self.held) }, limit: 300)
            try #require(loading, "\(poseName): the first load's skeleton never drew \(Self.held.filter { SnapshotFrames.frames[$0] == nil })")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })
            let firstLoad = SnapshotFrames.frames
            Self.shoot(window, "1-first-load", poseName)

            // The answer fails: the failed step.
            await gate.open()
            let failed = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: words.failed, in: window) != nil }, limit: 600)
            try #require(failed, "\(poseName): the failed screen never showed")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })
            let failedLater = try #require(SnapshotFrames.frames["welcome-top-later"])
            let failedPrimary = try #require(SnapshotFrames.frames["welcome-failed-primary"], "\(poseName): Try again isn't the foot's primary")
            Self.shoot(window, "2-failed", poseName)

            // Try again, its answer held again: the first load's skeleton.
            await gate.close()
            outages.heal()
            let tryAgain = try #require(AccessibilityTree.element(labelled: words.tryAgain, in: window))
            #expect(!Self.drawn(["welcome-skeleton-head"]), "\(poseName): the skeleton under the failed screen")
            // The frames stay: Set up later keeps its view, so it records
            // again only if it moves; the skeleton's pieces mount afresh.
            #expect(tryAgain.accessibilityActivate(), "\(poseName): Try again didn't press")
            let retrying = await SnapshotWindow.frames(until: { Self.drawn(Self.held) }, limit: 300)
            try #require(retrying, "\(poseName): the retry's skeleton never drew")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })
            let retry = SnapshotFrames.frames
            Self.shoot(window, "3-retry", poseName)

            for name in Self.held {
                let first = try #require(firstLoad[name])
                let again = try #require(retry[name])
                #expect(Self.same(first, again), "\(poseName): \(name) at \(again) on the retry, \(first) on the first load")
            }
            let skeletonPrimary = try #require(retry["welcome-skeleton-primary"])
            #expect(Self.same(failedLater, try #require(retry["welcome-top-later"])), "\(poseName): Set up later moved from the failed screen to the skeleton")
            // A capsule's words are its own width (the ghost is its least):
            // its trailing edge, top and height are the ghost's.
            #expect(Self.inPlace(failedPrimary, of: skeletonPrimary), "\(poseName): Try again at \(failedPrimary), the skeleton's primary at \(skeletonPrimary)")

            // The answer lands: the row and the foot's primary hold.
            await gate.open()
            let landed = await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-foot-primary"] != nil }, limit: 600)
            try #require(landed, "\(poseName): the step never landed")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })
            let stepLater = try #require(SnapshotFrames.frames["welcome-top-later"])
            let stepPrimary = try #require(SnapshotFrames.frames["welcome-foot-primary"])
            #expect(Self.same(stepLater, failedLater), "\(poseName): Set up later at \(stepLater) on the step, \(failedLater) on the failed screen")
            #expect(Self.inPlace(stepPrimary, of: skeletonPrimary), "\(poseName): Continue at \(stepPrimary), the skeleton's primary at \(skeletonPrimary)")
            Self.shoot(window, "4-landed", poseName)
        }

        /// Opened from the start or at a step, the failed screen is the
        /// config's heading and line, Set up later on the row's line and Try
        /// again in the foot, never the in-page card or a Close of its own.
        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func theFailedScreenIsAStepOfItsOwn(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            for start in [SetupPart?.none, .watching] {
                let model = DemoServices.model(.signedIn, outages: DemoOutages([.welcome]))
                await model.refresh()
                let words = model.config.welcome
                let name = start.map { "\($0)" } ?? "opening"
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(
                    WelcomeCover(run: WelcomeRun(at: start, model: model), onClose: {}).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                AccessibilityTree.enable()

                let shown = await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: words.failed, in: window) != nil }, limit: 600)
                try #require(shown, "\(poseName) \(name): the failed screen never showed")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })

                let heading = try #require(AccessibilityTree.element(labelled: words.failed, in: window))
                #expect(heading.accessibilityTraits.contains(.header), "\(poseName) \(name): the heading isn't a header")
                let line = try #require(AccessibilityTree.element(labelled: words.failedBody, in: window), "\(poseName) \(name): no line under the heading")
                let later = try #require(AccessibilityTree.element(labelled: words.later, in: window), "\(poseName) \(name): no Set up later")
                let tryAgain = try #require(AccessibilityTree.element(labelled: words.tryAgain, in: window), "\(poseName) \(name): no Try again")
                #expect(AccessibilityTree.first(in: window) { $0.contains("The rest of the page is fine") } == nil, "\(poseName) \(name): the in-page card's line")
                #expect(AccessibilityTree.element(labelled: "Close", in: window) == nil, "\(poseName) \(name): a Close beside Set up later")

                let headingFrame = AccessibilityTree.frame(of: heading, in: window)
                let lineFrame = AccessibilityTree.frame(of: line, in: window)
                let laterFrame = AccessibilityTree.frame(of: later, in: window)
                let tryAgainFrame = AccessibilityTree.frame(of: tryAgain, in: window)
                // Set up later on the row's line, at the trailing side.
                let safeTop = window.rootViewController?.view.safeAreaInsets.top ?? 0
                let top = WelcomeTopChrome.top(pose: Pose(pose.size), windowSafeTop: safeTop, cameraLine: nil)
                #expect(abs(laterFrame.minY - top) < 1, "\(poseName) \(name): Set up later at \(laterFrame.minY), the row's line at \(top)")
                #expect(laterFrame.midX > window.bounds.midX, "\(poseName) \(name): Set up later isn't trailing")
                // The heading over its line, between the row and the foot.
                #expect(headingFrame.minY >= laterFrame.maxY, "\(poseName) \(name): the heading runs under the row")
                #expect(lineFrame.minY >= headingFrame.maxY - 0.5, "\(poseName) \(name): the line isn't under the heading")
                #expect(lineFrame.maxY <= tryAgainFrame.minY, "\(poseName) \(name): the line runs under the foot")
                // Try again in the foot, trailing, whole on screen.
                #expect(tryAgainFrame.maxY <= window.bounds.height && tryAgainFrame.minY > window.bounds.midY, "\(poseName) \(name): Try again at \(tryAgainFrame)")
                #expect(tryAgainFrame.midX > window.bounds.midX, "\(poseName) \(name): Try again isn't where Continue sits")
                #expect(tryAgainFrame.height >= 44, "\(poseName) \(name): Try again is \(tryAgainFrame.height) tall")
                Self.shoot(window, "failed-\(name)", poseName)
            }
        }

        private static func drawn(_ names: [String]) -> Bool {
            names.allSatisfy { SnapshotFrames.frames[$0] != nil && (SnapshotFrames.mounted[$0] ?? 0) > 0 }
        }

        private static func same(_ a: CGRect, _ b: CGRect) -> Bool {
            abs(a.minX - b.minX) <= 0.5 && abs(a.minY - b.minY) <= 0.5 && abs(a.width - b.width) <= 0.5 && abs(a.height - b.height) <= 0.5
        }

        /// A foot capsule where its ghost stands: trailing edge, top, height.
        private static func inPlace(_ capsule: CGRect, of ghost: CGRect) -> Bool {
            abs(capsule.maxX - ghost.maxX) <= 0.5 && abs(capsule.minY - ghost.minY) <= 0.5 && abs(capsule.height - ghost.height) <= 0.5
        }

        private static func shoot(_ window: UIWindow, _ step: String, _ poseName: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(
                SnapshotWindow.draw(window),
                to: URL(filePath: folder).appending(path: "welcome-failed-\(step)-\(poseName).png")
            )
        }
    }
}
