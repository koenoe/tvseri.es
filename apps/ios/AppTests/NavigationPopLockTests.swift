import Testing
import UIKit
@testable import tvseries

/// A page's pop lock (`NavigationPopLock`) holds the stack's back gestures
/// while its own overlay is up, and only while its page is on top: a page
/// pushed over it (a person from the cast card, a landing, a series) keeps
/// its edge swipe, whatever the covered page still asks for.
extension WindowSuites {
    @MainActor
    @Suite struct NavigationPopLockTests {
        @Test func thePageOnTopLocksAndReleasesTheStacksBackGestures() async throws {
            let (window, nav, lock) = try Self.stack()
            defer { window.isHidden = true }
            nav.pushViewController(Self.page(lock: lock), animated: false)
            try await Task.sleep(for: .milliseconds(200))
            lock.setLocked(true)
            #expect(Self.popEnabled(nav) == false)
            lock.setLocked(false)
            #expect(Self.popEnabled(nav) == true)
        }

        @Test func aCoveredPageNeverLocksThePageOnTop() async throws {
            let (window, nav, lock) = try Self.stack()
            defer { window.isHidden = true }
            nav.pushViewController(Self.page(lock: lock), animated: false)
            try await Task.sleep(for: .milliseconds(200))
            // The series page's card is up, then a person is pushed over it.
            lock.setLocked(true)
            nav.pushViewController(UIViewController(), animated: false)
            try await Task.sleep(for: .milliseconds(200))
            #expect(Self.popEnabled(nav) == true, "the push left the stack locked")
            // The covered page redraws with its overlay still counted as up
            // (its leave settling, Debug's start reopening it).
            lock.setLocked(true)
            #expect(Self.popEnabled(nav) == true, "a covered page locked the page on top")
            // Back on top, its lock holds again.
            nav.popViewController(animated: false)
            try await Task.sleep(for: .milliseconds(200))
            lock.setLocked(true)
            #expect(Self.popEnabled(nav) == false, "the page back on top didn't lock")
        }

        private static func stack() throws -> (UIWindow, UINavigationController, LockController) {
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
                throw SnapshotWindow.SnapshotError.noScene
            }
            let nav = UINavigationController(rootViewController: UIViewController())
            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(x: 0, y: 0, width: 466, height: 678)
            window.rootViewController = nav
            window.makeKeyAndVisible()
            return (window, nav, LockController(zooms: true))
        }

        /// A page holding the lock as SwiftUI hosts it: a child controller.
        private static func page(lock: LockController) -> UIViewController {
            let page = UIViewController()
            page.addChild(lock)
            page.view.addSubview(lock.view)
            lock.didMove(toParent: page)
            return page
        }

        private static func popEnabled(_ nav: UINavigationController) -> Bool {
            (nav.interactivePopGestureRecognizer?.isEnabled ?? true)
                && (nav.interactiveContentPopGestureRecognizer?.isEnabled ?? true)
        }
    }
}
