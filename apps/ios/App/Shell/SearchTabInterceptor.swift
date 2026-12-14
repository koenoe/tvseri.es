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
            // In case TabView's UITabBarController finishes mounting on the next tick.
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
        private let searchTitle: String

        init(onSearchTap: @escaping () -> Void) {
            self.onSearchTap = onSearchTap
            self.searchTitle = String(localized: .tabSearch)
        }

        func attach(from anchor: UIViewController) {
            guard let tabs = findTabBarController(from: anchor) else { return }
            if tabs.delegate === self {
                tabController = tabs
                return
            }
            // SwiftUI can replace the tab controller's delegate on updates; wrap the latest one.
            originalDelegate = tabs.delegate
            tabController = tabs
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

        private func isSearchTab(_ tab: UITab, in controller: UITabBarController) -> Bool {
            if tab is UISearchTab { return true }
            if tab.title == searchTitle { return true }
            return controller.tabs.count >= 4 && tab === controller.tabs.last
        }

        func tabBarController(_ tabBarController: UITabBarController, shouldSelectTab tab: UITab) -> Bool {
            if isSearchTab(tab, in: tabBarController) {
                onSearchTap()
                return false
            }
            return originalDelegate?.tabBarController?(tabBarController, shouldSelectTab: tab) ?? true
        }

        func tabBarController(_ tabBarController: UITabBarController, shouldSelect viewController: UIViewController) -> Bool {
            if let tab = viewController.tab, isSearchTab(tab, in: tabBarController) {
                onSearchTap()
                return false
            }
            if let vcs = tabBarController.viewControllers, vcs.count >= 4, viewController === vcs.last {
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
