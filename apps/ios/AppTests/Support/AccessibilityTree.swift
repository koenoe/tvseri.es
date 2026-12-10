import Foundation
import UIKit

/// What VoiceOver would find in a window: for a test that reads or presses
/// a control by its label, as a person using VoiceOver would.
@MainActor
enum AccessibilityTree {
    /// The first accessibility element with this label in the window.
    static func element(labelled label: String, in window: UIWindow) -> NSObject? {
        first(in: window) { $0 == label }
    }

    /// The first accessibility element whose label matches.
    static func first(in window: UIWindow, where matches: (String) -> Bool) -> NSObject? {
        var found: NSObject?
        walk(window) { element, label in
            guard matches(label) else { return false }
            found = element
            return true
        }
        return found
    }

    /// The labels of the window's content: what VoiceOver finds outside the
    /// navigation bars (whose toolbar items `ToolbarItems` reads).
    static func contentLabels(in window: UIWindow) -> [String] {
        var labels: [String] = []
        walk(window, skipping: { $0 is UINavigationBar }) { _, label in
            labels.append(label)
            return false
        }
        return labels
    }

    /// Every accessibility element under `root` with its label, until
    /// `visit` returns true; a view `skipping` names is left out with all
    /// under it.
    private static func walk(
        _ root: UIWindow,
        skipping: (UIView) -> Bool = { _ in false },
        visit: (NSObject, String) -> Bool
    ) {
        var stack: [NSObject] = [root]
        while let next = stack.popLast() {
            if let view = next as? UIView, skipping(view) { continue }
            if next !== root, next.isAccessibilityElement, let label = next.accessibilityLabel, visit(next, label) { return }
            if let view = next as? UIView { stack.append(contentsOf: view.subviews) }
            if let elements = next.accessibilityElements as? [NSObject] {
                stack.append(contentsOf: elements)
            } else {
                let count = next.accessibilityElementCount()
                if count != NSNotFound, count > 0 {
                    stack.append(contentsOf: (0..<count).compactMap { next.accessibilityElement(at: $0) as? NSObject })
                }
            }
        }
    }

    /// SwiftUI builds its accessibility elements only while an assistive
    /// technology runs: a test that reads the tree switches it on before it
    /// shows its view.
    static func enable() { enableOnce }

    /// Automation on, as UI testing and VoiceOver switch it (the switch
    /// AccessibilitySnapshot uses), once per test process.
    private static let enableOnce: Void = {
        guard let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW),
              let symbol = dlsym(library, "_AXSSetAutomationEnabled")
        else { return }
        typealias SetEnabled = @convention(c) (Int32) -> Void
        unsafeBitCast(symbol, to: SetEnabled.self)(1)
    }()
}
