import UIKit

/// The toolbar items a window shows: SwiftUI's toolbar becomes the
/// navigation items' bar button items, read from every view controller in
/// the window. (A test window draws no Duo vertical bar: these are the items
/// the system would move there.)
@MainActor
enum ToolbarItems {
    /// Whether the shown item titled `label` is enabled, nil if there's none.
    static func enabled(_ label: String, in window: UIWindow) -> Bool? {
        shown(in: window).first { $0.label == label }?.enabled
    }

    /// The shown items as "label(enabled)", for a failure's message.
    static func describe(_ window: UIWindow) -> String {
        shown(in: window).map { "\($0.label)(\($0.enabled))" }.joined(separator: " ")
    }

    static func shown(in window: UIWindow) -> [(label: String, enabled: Bool)] {
        window.rootViewController.map { shown(under: $0) } ?? []
    }

    /// The shown items of `root` and every controller under it (one tab's).
    static func shown(under root: UIViewController) -> [(label: String, enabled: Bool)] {
        var controllers = [root]
        var found: [(label: String, enabled: Bool)] = []
        while let controller = controllers.popLast() {
            controllers.append(contentsOf: controller.children)
            if let presented = controller.presentedViewController { controllers.append(presented) }
            let navigation = controller.navigationItem
            let groups = navigation.leadingItemGroups + navigation.trailingItemGroups
            let items = (navigation.leftBarButtonItems ?? []) + (navigation.rightBarButtonItems ?? [])
                + groups.flatMap(\.barButtonItems)
            for item in items where !item.isHidden {
                let labels = [item.title, item.accessibilityLabel].compactMap { $0 } + viewLabels(item.customView)
                if let label = labels.first(where: { !$0.isEmpty }) {
                    found.append((label, item.isEnabled))
                }
            }
        }
        return found
    }

    /// The accessibility labels in a custom bar item's view.
    private static func viewLabels(_ view: UIView?) -> [String] {
        guard let view else { return [] }
        var labels: [String] = []
        var stack: [NSObject] = [view]
        while let next = stack.popLast() {
            if let label = next.accessibilityLabel, !label.isEmpty { labels.append(label) }
            if let view = next as? UIView { stack.append(contentsOf: view.subviews) }
            if let elements = next.accessibilityElements as? [NSObject] { stack.append(contentsOf: elements) }
        }
        return labels
    }
}

extension ToolbarItems {
    /// The Library's split view, where the window holds one.
    static func split(in window: UIWindow) -> UISplitViewController? {
        var controllers: [UIViewController] = window.rootViewController.map { [$0] } ?? []
        while let controller = controllers.popLast() {
            if let split = controller as? UISplitViewController { return split }
            controllers.append(contentsOf: controller.children)
        }
        return nil
    }

    /// The page's bar: the split view's detail column, or the whole window
    /// where there is no split view (closed).
    static func pageBar(in window: UIWindow) -> [(label: String, enabled: Bool)] {
        guard let detail = split(in: window)?.viewController(for: .secondary) else { return shown(in: window) }
        return shown(under: detail)
    }

    /// The menu's own bar: the split view's sidebar column.
    static func menuBar(in window: UIWindow) -> [(label: String, enabled: Bool)] {
        guard let sidebar = split(in: window)?.viewController(for: .primary) else { return [] }
        return shown(under: sidebar)
    }
}
