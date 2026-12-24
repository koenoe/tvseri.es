import UIKit

/// The Library's menus on screen, by the identity that heads each: one per
/// sidebar drawn.
@MainActor
enum LibraryMenus {
    static func frames(in window: UIWindow) -> [CGRect] {
        identities(in: window).map { AccessibilityTree.frame(of: $0, in: window) }
    }

    static func labels(in window: UIWindow) -> [String] {
        identities(in: window).compactMap(\.accessibilityLabel)
    }

    private static func identities(in window: UIWindow) -> [NSObject] {
        AccessibilityTree.elements(identified: "library-landing", in: window)
    }
}
