import UIKit

/// The navigation bars a window draws, read from its views.
@MainActor
enum NavigationBars {
    /// Every navigation bar on screen (not hidden, not faded out).
    static func shown(in window: UIWindow) -> [UINavigationBar] {
        var views: [UIView] = [window]
        var found: [UINavigationBar] = []
        while let view = views.popLast() {
            if let bar = view as? UINavigationBar, !bar.isHidden, bar.alpha > 0 {
                found.append(bar)
            }
            views.append(contentsOf: view.subviews)
        }
        return found
    }

    /// The deepest navigation stack on screen, one of a single page too;
    /// `presented`: those of a sheet or cover over the page as well.
    static func deepestStack(in window: UIWindow, presented: Bool = false) -> UINavigationController? {
        var best: UINavigationController?
        var controllers = window.rootViewController.map { [$0] } ?? []
        while let next = controllers.popLast() {
            if let stack = next as? UINavigationController, stack.viewIfLoaded?.window != nil,
               stack.viewControllers.count > (best?.viewControllers.count ?? 0) {
                best = stack
            }
            controllers.append(contentsOf: next.children)
            if presented, let over = next.presentedViewController { controllers.append(over) }
        }
        return best
    }

    /// What a bar's backdrop draws: the views inside its background
    /// (`_UIBarBackground`) that show. A bar whose background is hidden
    /// (`toolbarBackgroundVisibility(.hidden)`) draws none; a visible one
    /// draws its material (a `UIVisualEffectView`) or its colour (a
    /// `UIImageView`), measured 12 Dec on iOS 27.2.
    static func backdrop(of bar: UINavigationBar) -> [UIView] {
        bar.subviews
            .filter { String(describing: type(of: $0)).hasSuffix("BarBackground") }
            .flatMap(\.subviews)
            .filter { !$0.isHidden && $0.alpha > 0.01 }
    }
}
