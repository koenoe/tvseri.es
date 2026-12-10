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
