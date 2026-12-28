import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A step's change with the keyboard up: what was on screen goes at
    /// once and only what comes slides in, as without one. Pick a username
    /// stood through Bring in the rest until the keyboard was down (owner,
    /// 28 Dec).
    @MainActor
    struct WelcomeStepLeaveTests {
        enum Way: CaseIterable { case `continue`, back }

        /// The username step as members reach it, from the step before; in a
        /// window the keyboard moves, as on the device.
        @Test(arguments: Way.allCases)
        func onlyWhatComesMovesWithTheKeyboardUp(_ way: Way) async throws {
            AccessibilityTree.enable()
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let run = WelcomeRun(at: .watched, model: model)
            let window = SnapshotWindow.showBare(
                WelcomeCover(run: run, onClose: {}).environment(model),
                size: SnapshotWindow.closed.size,
                in: scene
            )
            defer {
                window.endEditing(true)
                window.isHidden = true
            }
            try #require(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600))
            await SnapshotWindow.settle()
            let actions = try #require(run.session.welcome?.actions)
            func press(_ label: String) throws {
                let button = try #require(AccessibilityTree.first(in: window) { $0 == label }, "no \(label)")
                #expect(ToolbarItems.press(button, in: window), "\(label) can't be pressed")
            }
            try press(run.session.flow.primaryLabel(picked: run.session.count(.watched), actions: actions))
            try #require(await SnapshotWindow.frames(until: { window.firstTextField != nil && run.session.flow.part == .username }, limit: 300))
            await SnapshotWindow.settle()

            let field = try #require(window.firstTextField)
            let foot = { SnapshotFrames.frames["welcome-foot-primary"]?.minY ?? 0 }
            let resting = foot()
            try SimulatorKeyboard.allowFullHeight()
            field.becomeFirstResponder()
            try #require(await SnapshotWindow.frames(until: { foot() < resting - 100 }, limit: 300), "the keyboard moved nothing, so nothing was measured")
            await SnapshotWindow.settle()

            try press(way == .back ? actions.back : actions.continue)
            var stood = 0, faintest: CGFloat = 1, furthest: CGFloat = 0
            for _ in 0..<60 {
                await SnapshotWindow.frames(1)
                if field.window != nil { stood += 1 }
                guard let page = PageMotionProbe.largestScroll(in: window), !field.isDescendant(of: page) else { continue }
                let drawn = Self.drawn(page, in: window)
                faintest = min(faintest, drawn.opacity)
                furthest = max(furthest, drawn.x * (way == .back ? -1 : 1))
            }
            #expect(run.session.flow.part == (way == .back ? .watched : .history))
            #expect(stood <= 1, "Pick a username was still drawn for \(stood) of 60 frames")
            #expect(faintest < 0.7 && furthest > 5, "the step didn't slide in: from \(furthest) pt aside at opacity \(faintest)")
            #expect(Self.drawn(try #require(PageMotionProbe.largestScroll(in: window)), in: window) == (0, 1), "the step didn't arrive")
        }

        /// Where a view is on screen this frame, mid-animation too: how far
        /// aside, and how much of it shows.
        private static func drawn(_ view: UIView, in window: UIWindow) -> (x: CGFloat, opacity: CGFloat) {
            var opacity: CGFloat = 1
            var x: CGFloat = 0
            var layer: CALayer? = view.layer
            while let next = layer, next !== window.layer {
                let shown = next.presentation() ?? next
                opacity *= CGFloat(shown.opacity)
                x += shown.frame.minX - (next.superlayer?.bounds.minX ?? 0)
                layer = next.superlayer
            }
            return (x.rounded(), opacity)
        }
    }
}
