import SwiftUI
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

        private enum Card: String, @MainActor DuoOverlay {
            case day

            var id: String { rawValue }
            var wideForm: DuoWideForm { .modal }
            var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
        }

        /// A member's Library, pushed, never locked its stack: a drag in its
        /// calendar day's card could pop the page. The host locks for every
        /// page it presents over.
        @Test(arguments: [false, true])
        func everyPageUnderTheHostIsHeldWhileACardIsUp(wide: Bool) async throws {
            let pose = wide ? SnapshotWindow.wide : SnapshotWindow.closed
            let presenter = OverlayPresenter<Card>()
            let page = Color.black.duoOverlays(presenter) { _ in
                Text(verbatim: "Sheet")
            } cardHeader: { _ in
                EmptyView()
            } cardBody: { _, _ in
                Text(verbatim: "Card").frame(height: 120)
            } cardFill: { _, _ in
                Color.gray
            } panels: { target in
                WideModalOverlay(item: target, onClose: { presenter.close() }) { _ in
                    Text(verbatim: "Panel")
                } background: { _ in
                    Color.gray
                }
            }
            let root = NavigationStack(path: .constant([1])) {
                Color.black.navigationDestination(for: Int.self) { _ in page }
            }
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { (NavigationBars.deepestStack(in: window)?.viewControllers.count ?? 0) > 1 }, limit: 240)
            let nav = try #require(NavigationBars.deepestStack(in: window), "\(pose.name): no stack")
            try #require(nav.viewControllers.count > 1, "\(pose.name): no pushed page")
            await SnapshotWindow.frames(until: { nav.transitionCoordinator == nil }, limit: 240)
            #expect(Self.popEnabled(nav), "\(pose.name): locked with nothing open")

            presenter.open(.day)
            await SnapshotWindow.frames(until: { !Self.popEnabled(nav) }, limit: 240)
            #expect(!Self.popEnabled(nav), "\(pose.name): the page can be swiped away under its card")
            presenter.close()
            await SnapshotWindow.frames(until: { Self.popEnabled(nav) }, limit: 240)
            #expect(Self.popEnabled(nav), "\(pose.name): the stack stayed locked")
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
