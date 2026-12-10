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

    /// Every accessibility element whose label matches.
    static func elements(in window: UIWindow, where matches: (String) -> Bool) -> [NSObject] {
        var found: [NSObject] = []
        walk(window) { element, label in
            if matches(label) { found.append(element) }
            return false
        }
        return found
    }

    /// An element's frame in the window's coordinates (SwiftUI's `.global`).
    static func frame(of element: NSObject, in window: UIWindow) -> CGRect {
        window.convert(element.accessibilityFrame, from: window.screen.coordinateSpace)
    }

    /// Every accessibility element under `root` with its label, until
    /// `visit` returns true.
    private static func walk(_ root: NSObject, visit: (NSObject, String) -> Bool) {
        var stack: [NSObject] = [root]
        while let next = stack.popLast() {
            if next !== root, next.isAccessibilityElement, let label = next.accessibilityLabel, visit(next, label) { return }
            stack.append(contentsOf: children(of: next))
        }
    }

    private static func children(of node: NSObject) -> [NSObject] {
        var children: [NSObject] = (node as? UIView)?.subviews ?? []
        if let elements = node.accessibilityElements as? [NSObject] {
            children += elements
        } else {
            let count = node.accessibilityElementCount()
            if count != NSNotFound, count > 0 {
                children += (0..<count).compactMap { node.accessibilityElement(at: $0) as? NSObject }
            }
        }
        return children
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
