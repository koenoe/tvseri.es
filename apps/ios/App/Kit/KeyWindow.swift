import UIKit

extension UIApplication {
    /// The active scene's key window: where a sheet is anchored and the
    /// keyboard's frame is read.
    var activeKeyWindow: UIWindow? {
        connectedScenes
            .compactMap { ($0 as? UIWindowScene)?.keyWindow }
            .first
    }
}

extension UIWindow {
    /// The controller on top, where the system puts a sheet of its own.
    var topController: UIViewController? {
        var top = rootViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }
}
