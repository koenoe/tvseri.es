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
            let search = SearchState(defaults: try #require(UserDefaults(suiteName: "return-\(UUID().uuidString)")))
            let root = ShellView(initialTab: tab, initialLibrary: tab == .library ? .watching : nil, search: search)
                .environment(model)
                .windowLayout()
                .tint(.white)
            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.rootViewController = UIHostingController(rootView: root)
            window.makeKeyAndVisible()
            defer {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }
            try await Task.sleep(for: .seconds(2))
            try SimulatorKeyboard.allowFullHeight()

            search.open(focus: true)
            search.query = "bear"
            try await Task.sleep(for: .seconds(2))
            let result = try #require(
                AccessibilityTree.first(in: window) { $0.hasPrefix("The Bear") },
                "\(label): no result for bear"
            )
            #expect(result.accessibilityActivate(), "\(label): the result didn't take the press")
            try await Task.sleep(for: .seconds(2))
            #expect(!search.isOpen, "\(label): Search stayed up over the series page")

            let stack = try #require(Self.deepestPushedStack(in: window), "\(label): no stack with the series on it")
            stack.popViewController(animated: true)
            try await Task.sleep(for: .seconds(2))

            #expect(search.isOpen, "\(label): Back didn't bring Search back")
            #expect(search.query == "bear", "\(label): Back brought Search back without its query")
            let field = try #require(Self.textField(in: window), "\(label): Search came back without its field")
            #expect(field.isFirstResponder, "\(label): the field isn't focused")
            let fieldFrame = field.convert(field.bounds, to: window)
            let keyboardTop = Self.keyboardTop(in: window)
            #expect(keyboardTop < pose.size.height - 120, "\(label): the keyboard isn't up (top \(keyboardTop))")
            #expect(fieldFrame.maxY <= keyboardTop, "\(label): the field \(fieldFrame) sits under the keyboard at \(keyboardTop)")
            #expect(fieldFrame.minY >= 0, "\(label): the field \(fieldFrame) is off the window's top")
        }

        private static func deepestPushedStack(in window: UIWindow) -> UINavigationController? {
            func walk(_ controller: UIViewController) -> UINavigationController? {
                for child in controller.children {
                    if let found = walk(child) { return found }
                }
                if let stack = controller as? UINavigationController, stack.viewControllers.count > 1 { return stack }
                return nil
            }
            return window.rootViewController.flatMap(walk)
        }

        private static func textField(in view: UIView) -> UITextField? {
            if let field = view as? UITextField { return field }
            for child in view.subviews {
                if let found = textField(in: child) { return found }
            }
            return nil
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
