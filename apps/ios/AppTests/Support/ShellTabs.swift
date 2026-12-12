import UIKit

/// The shell's tabs as the system holds them: the `UITabBarController` a
/// `TabView` becomes, each tab's controllers and their bar items.
@MainActor
enum ShellTabs {
    static func controller(in window: UIWindow) -> UITabBarController? {
        var controllers: [UIViewController] = window.rootViewController.map { [$0] } ?? []
        while let controller = controllers.popLast() {
            if let tabs = controller as? UITabBarController { return tabs }
            controllers.append(contentsOf: controller.children)
        }
        return nil
    }

    /// The tab on show, by its title.
    static func selected(in window: UIWindow) -> String? {
        controller(in: window)?.selectedTab?.title
    }

    /// Picks the tab titled `title` as a tap on it does. A tap that moves
    /// the controller reaches SwiftUI through the move alone: its
    /// coordinator implements no `shouldSelectTab`, and it hears the
    /// `selectedTab` change, so a delegate call after it made a second
    /// selection, which toggled Search shut again (12 Dec). A tap on the tab
    /// already on show moves nothing and reaches it through `didSelectTab`.
    static func select(_ title: String, in window: UIWindow) {
        guard let tabs = controller(in: window),
              let tab = tabs.tabs.first(where: { $0.title == title }) else { return }
        if let previous = tabs.selectedTab, previous === tab {
            tabs.delegate?.tabBarController?(tabs, didSelectTab: tab, previousTab: previous)
        } else {
            tabs.selectedTab = tab
        }
    }

    /// The bar items held by every tab that isn't on show, as
    /// "tab: label": none may be, or the Duo's vertical bar shows them over
    /// the tab that is (owner on the Duo, 11 Dec).
    static func hiddenTabsItems(in window: UIWindow) -> [String] {
        guard let tabs = controller(in: window) else { return [] }
        // `viewControllers` is nil for a TabView's `UITab`s: the tabs'
        // hosts are the controller's children.
        let selected = tabs.selectedViewController
        return tabs.children.filter { $0 !== selected }.flatMap { controller in
            ToolbarItems.shown(under: controller).map { "\(controller.tab?.title ?? "?"): \($0.label)" }
        }
    }
}
