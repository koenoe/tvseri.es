import UIKit

/// A push or pop in flight in a window's stacks.
@MainActor
enum StackTransition {
    /// Runs `action` once the window's push or pop has finished (or been
    /// cancelled), or at once when none is running. A keyboard raised
    /// mid-transition rises without the keyboard safe area SwiftUI gives
    /// the rest of the window: Search reopened by Back drew its card at the
    /// bezel, under the keyboard (11 Dec, `SearchReturnWindowTests`).
    static func afterCurrent(in window: UIWindow?, _ action: @escaping @MainActor () -> Void) {
        guard let coordinator = window?.rootViewController.flatMap(running) else { return action() }
        coordinator.animate(alongsideTransition: nil) { _ in action() }
    }

    private static func running(in controller: UIViewController) -> UIViewControllerTransitionCoordinator? {
        if let stack = controller as? UINavigationController, let coordinator = stack.transitionCoordinator {
            return coordinator
        }
        for child in controller.children {
            if let coordinator = running(in: child) { return coordinator }
        }
        return nil
    }
}
