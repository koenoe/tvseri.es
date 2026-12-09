import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The shell registers ⌘K and ⌘F with UIKit, and Search's Close circle
    /// registers Escape, wherever focus is: the hardware-keyboard half of
    /// DESIGN.md's Search that a UI test can't fully reach (the simulator
    /// keeps ⌘K for its own software-keyboard toggle).
    @MainActor
    struct ShellKeyCommandsTests {
        @Test(arguments: [false, true])
        func searchShortcutsAreRegistered(searchOpen: Bool) async throws {
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let model = DemoServices.model(.signedOut)
            await model.refresh()
            let search = SearchState(defaults: try #require(UserDefaults(suiteName: "keys-\(UUID().uuidString)")))
            let controller = UIHostingController(rootView: ShellView(search: search).environment(model).windowLayout())
            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }
            try await Task.sleep(for: .seconds(1))
            if searchOpen {
                search.open(focus: true)
                try await Task.sleep(for: .seconds(1))
            }

            let commands = Self.keyCommands(in: window)
            let described = commands.map { "\($0.input ?? "?")+\($0.modifierFlags.rawValue)" }.sorted()
            for key in ["k", "f"] {
                #expect(commands.contains { $0.input == key && $0.modifierFlags == .command }, "⌘\(key.uppercased()) missing (open: \(searchOpen)): \(described)")
            }
            if searchOpen {
                #expect(commands.contains { $0.input == UIKeyCommand.inputEscape }, "Escape missing with Search open: \(described)")
            }
        }

        /// Every key command UIKit could find from any responder in the
        /// window: its views and their view controllers.
        private static func keyCommands(in window: UIWindow) -> [UIKeyCommand] {
            var found: [UIKeyCommand] = []
            func visit(_ view: UIView) {
                found += view.keyCommands ?? []
                if let owner = view.next as? UIViewController {
                    found += owner.keyCommands ?? []
                }
                view.subviews.forEach(visit)
            }
            visit(window)
            return found
        }
    }
}
