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

    /// The buttons and links VoiceOver stops on with nothing to say.
    static func nameless(in window: UIWindow) -> [NSObject] {
        var found: [NSObject] = []
        var stack: [NSObject] = [window]
        while let next = stack.popLast() {
            let isControl = next.accessibilityTraits.contains(.button) || next.accessibilityTraits.contains(.link)
            if next !== window, next.isAccessibilityElement, isControl, (next.accessibilityLabel ?? "").isEmpty { found.append(next) }
            stack.append(contentsOf: children(of: next))
        }
        return found
    }

    /// Every label in the order VoiceOver swipes through them: a container's
    /// elements where it names them, else its subviews.
    static func swipeOrder(in window: UIWindow) -> [String] {
        func visit(_ node: NSObject) -> [String] {
            if node !== window, node.isAccessibilityElement { return node.accessibilityLabel.map { [$0] } ?? [] }
            if node.accessibilityElementsHidden { return [] }
            let named = node.accessibilityElements as? [NSObject] ?? {
                let count = node.accessibilityElementCount()
                return count == NSNotFound ? [] : (0..<count).compactMap { node.accessibilityElement(at: $0) as? NSObject }
            }()
            return (named.isEmpty ? (node as? UIView)?.subviews ?? [] : named).flatMap(visit)
        }
        return visit(window)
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
    static func enable() { turn(on: true) }

    /// Off again: a test that counts frames measures the app without the
    /// tree's own work in each of them
    static func disable() { turn(on: false) }

    /// Automation, as UI testing and VoiceOver switch it (the switch
    /// AccessibilitySnapshot uses).
    private static func turn(on: Bool) {
        guard let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW),
              let symbol = dlsym(library, "_AXSSetAutomationEnabled")
        else { return }
        typealias SetEnabled = @convention(c) (Int32) -> Void
        unsafeBitCast(symbol, to: SetEnabled.self)(on ? 1 : 0)
    }
}
