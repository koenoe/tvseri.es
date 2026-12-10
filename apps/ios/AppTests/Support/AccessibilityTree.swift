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
        var stack: [NSObject] = [window]
        while let next = stack.popLast() {
            if next !== window, next.isAccessibilityElement, let label = next.accessibilityLabel, matches(label) { return next }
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
        return nil
    }
}
