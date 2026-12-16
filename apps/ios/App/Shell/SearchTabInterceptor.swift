import SwiftUI
import UIKit

/// Intercepts taps on the Search tab circle before `UITabBarController`
/// switches away from the active tab.
///
/// SwiftUI's `TabView` coordinator doesn't implement
/// `tabBarController(_:shouldSelectTab:)`, so tapping the Search tab briefly
/// switches `UITabBarController.selectedTab` to Search's empty tab (flashing a
/// pitch-black frame on iPhone 18 Pro / Duo) until a subsequent SwiftUI turn
/// forces the controller back (`searchTabTaps`). Returning `false` from
/// `shouldSelectTab` prevents that switch altogether: the active page stays
/// mounted on every frame, Search opens immediately, and `ShellView.body`
/// never re-runs.
struct SearchTabInterceptor: UIViewControllerRepresentable {
    /// The Search tab's identifier (`customizationID` on its `Tab`): the one
    /// tab this intercepts besides a system `UISearchTab`, whatever its
    /// place, so a tab added later is never taken for Search.
    static let searchTabID = "tvseries.search"

    let onSearchTap: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onSearchTap: onSearchTap)
    }

    func makeUIViewController(context: Context) -> AnchorController {
        let controller = AnchorController()
        controller.onLayout = { [weak coordinator = context.coordinator, weak controller] in
            guard let coordinator, let controller else { return }
            coordinator.attach(from: controller)
        }
        return controller
    }

    func updateUIViewController(_ uiViewController: AnchorController, context: Context) {
        context.coordinator.onSearchTap = onSearchTap
        context.coordinator.attach(from: uiViewController)
    }

    static func dismantleUIViewController(_ uiViewController: AnchorController, coordinator: Coordinator) {
        coordinator.detach()
    }

    /// Whether `tab` is the shell's Search tab.
    static func isSearchTab(_ tab: UITab) -> Bool {
        tab is UISearchTab || tab.identifier == searchTabID
    }

    @MainActor
    final class AnchorController: UIViewController {
        var onLayout: (() -> Void)?

        override func loadView() {
            let empty = UIView()
            empty.isHidden = true
            empty.isUserInteractionEnabled = false
            view = empty
        }

        override func viewDidAppear(_ animated: Bool) {
            super.viewDidAppear(animated)
            onLayout?()
        }

        override func viewDidLayoutSubviews() {
            super.viewDidLayoutSubviews()
            onLayout?()
        }

        override func didMove(toParent parent: UIViewController?) {
            super.didMove(toParent: parent)
            onLayout?()
            // In case TabView's UITabBarController finishes mounting on the
            // next tick: kept as e95a7d51a timed it, so the delegate is in
            // place before the first tap can reach the tab controller.
            DispatchQueue.main.async { [weak self] in
                self?.onLayout?()
            }
        }
    }

    @MainActor
    final class Coordinator: NSObject, UITabBarControllerDelegate {
        var onSearchTap: () -> Void
        private weak var tabController: UITabBarController?
        nonisolated(unsafe) private weak var originalDelegate: (any UITabBarControllerDelegate)?

        init(onSearchTap: @escaping () -> Void) {
            self.onSearchTap = onSearchTap
        }

        /// Wraps the tab controller's delegate, at the same moments as ever
        /// (every layout, appearance and move). The controller is looked for
        /// once while it stays in the window; after that a layout costs one
        /// identity check, and the delegate is wrapped again only when
        /// SwiftUI has replaced it.
        func attach(from anchor: UIViewController) {
            // The one found before, while it's still the window's.
            if let tabs = tabController, tabs.viewIfLoaded?.window != nil {
                if tabs.delegate !== self { wrap(tabs) }
                return
            }
            guard let tabs = findTabBarController(from: anchor) else { return }
            tabController = tabs
            wrap(tabs)
        }

        /// Takes the place of `tabs`' delegate, forwarding to it.
        func wrap(_ tabs: UITabBarController) {
            guard tabs.delegate !== self else { return }
            originalDelegate = tabs.delegate
            tabs.delegate = self
        }

        func detach() {
            if let tabs = tabController, tabs.delegate === self {
                tabs.delegate = originalDelegate
            }
            tabController = nil
            originalDelegate = nil
        }

        private func findTabBarController(from anchor: UIViewController) -> UITabBarController? {
            if let tabs = anchor.tabBarController { return tabs }
            guard let root = anchor.viewIfLoaded?.window?.rootViewController ?? topParent(of: anchor) else {
                return nil
            }
            var stack: [UIViewController] = [root]
            while let current = stack.popLast() {
                if let tabs = current as? UITabBarController { return tabs }
                stack.append(contentsOf: current.children)
            }
            return nil
        }

        private func topParent(of controller: UIViewController) -> UIViewController? {
            var current: UIViewController? = controller
            while let parent = current?.parent {
                current = parent
            }
            return current
        }

        func tabBarController(_ tabBarController: UITabBarController, shouldSelectTab tab: UITab) -> Bool {
            if SearchTabInterceptor.isSearchTab(tab) {
                onSearchTap()
                return false
            }
            return originalDelegate?.tabBarController?(tabBarController, shouldSelectTab: tab) ?? true
        }

        func tabBarController(_ tabBarController: UITabBarController, shouldSelect viewController: UIViewController) -> Bool {
            if let tab = viewController.tab, SearchTabInterceptor.isSearchTab(tab) {
                onSearchTap()
                return false
            }
            return originalDelegate?.tabBarController?(tabBarController, shouldSelect: viewController) ?? true
        }

        nonisolated override func responds(to aSelector: Selector!) -> Bool {
            if super.responds(to: aSelector) { return true }
            return originalDelegate?.responds(to: aSelector) ?? false
        }

        nonisolated override func forwardingTarget(for aSelector: Selector!) -> Any? {
            if let originalDelegate, originalDelegate.responds(to: aSelector) {
                return originalDelegate
            }
            return super.forwardingTarget(for: aSelector)
        }
    }
}
