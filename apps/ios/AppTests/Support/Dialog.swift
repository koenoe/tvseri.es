import UIKit

/// The alert or action sheet a window shows, over whatever presents it
/// (SwiftUI's alerts and confirmation dialogs are `UIAlertController`s).
enum Dialog {
    @MainActor
    static func shown(in window: UIWindow) -> UIAlertController? {
        var controller = window.rootViewController
        while let next = controller?.presentedViewController {
            if let alert = next as? UIAlertController { return alert }
            controller = next
        }
        return nil
    }
}
