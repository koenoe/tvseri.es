import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Back from a series Search opened brings Search back as it was, in
    /// every pose (DESIGN.md, Search). 11 Dec, the owner's Duo held tall on
    /// the Library's Watching page: the card came back with its results but
    /// the field and Close under the keyboard. The simulator can't be held
    /// tall, so this is the live shell in a window of each pose: a result
    /// pressed as VoiceOver would, the stack popped as its Back does, then
    /// the field read against the keyboard's layout guide.
    @MainActor
    struct SearchReturnWindowTests {
        enum Start: String, CaseIterable, Sendable {
            case library, home

            var tab: AppTab { self == .library ? .library : .home }
        }

        @Test(arguments: Start.allCases)
        func backBringsTheFieldBackAboveTheKeyboard(_ start: Start) async throws {
            for pose in [SnapshotWindow.tall, SnapshotWindow.closed] {
                try await check(pose: pose, tab: start.tab, label: "\(pose.name)-\(start.rawValue)")
            }
        }

        private func check(pose: SnapshotWindow.Pose, tab: AppTab, label: String) async throws {
            AccessibilityTree.enable()
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let search = try SearchState.fresh()
            let root = ShellView(initialTab: tab, library: LibraryNavigation(selection: tab == .library ? .watching : nil), search: search)
                .environment(model)
            let window = SnapshotWindow.showBare(root, size: pose.size, in: scene)
            defer {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }
            await SnapshotWindow.settle()
            try SimulatorKeyboard.allowFullHeight()

            search.open(focus: true)
            search.session.query = "bear"
            _ = await AccessibilityTree.element(in: window, limit: 600) { $0.hasPrefix("The Bear") }
            // Read again at rest: a row found as the card still opens is drawn anew
            await SnapshotWindow.settle()
            let result = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("The Bear") }, "\(label): no result for bear")
            #expect(result.accessibilityActivate(), "\(label): the result didn't take the press")
            #expect(await SnapshotWindow.frames(until: { !search.isOpen }, limit: 600), "\(label): Search stayed up over the series page")
            let pushed = await SnapshotWindow.frames(until: {
                NavigationBars.deepestStack(in: window).map { $0.viewControllers.count > 1 && $0.transitionCoordinator == nil } == true
            }, limit: 600)
            try #require(pushed, "\(label): no series on the stack")
            await SnapshotWindow.settle()
            NavigationBars.deepestStack(in: window)?.popViewController(animated: true)
            await SnapshotWindow.frames(until: { window.firstTextField?.isFirstResponder == true }, limit: 600)
            // The keyboard still rising takes its guide with it.
            await SnapshotWindow.frames(untilStill: { Self.keyboardTop(in: window) })

            #expect(search.isOpen, "\(label): Back didn't bring Search back")
            #expect(search.session.query == "bear", "\(label): Back brought Search back without its query")
            let field = try #require(window.firstTextField, "\(label): Search came back without its field")
            #expect(field.isFirstResponder, "\(label): the field isn't focused")
            let fieldFrame = field.convert(field.bounds, to: window)
            let keyboardTop = Self.keyboardTop(in: window)
            #expect(keyboardTop < pose.size.height - 120, "\(label): the keyboard isn't up (top \(keyboardTop))")
            #expect(fieldFrame.maxY <= keyboardTop, "\(label): the field \(fieldFrame) sits under the keyboard at \(keyboardTop)")
            #expect(fieldFrame.minY >= 0, "\(label): the field \(fieldFrame) is off the window's top")
        }

        /// The keyboard's top as UIKit places it in the window.
        private static func keyboardTop(in window: UIWindow) -> CGFloat {
            let host: UIView = window.rootViewController?.view ?? window
            let guide = host.keyboardLayoutGuide
            guide.usesBottomSafeArea = false
            host.layoutIfNeeded()
            return host.convert(guide.layoutFrame, to: window).minY
        }
    }
}
