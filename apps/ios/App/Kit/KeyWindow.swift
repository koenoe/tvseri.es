import UIKit

extension UIApplication {
    /// The active scene's key window, for keyboard and navigation geometry.
    var activeKeyWindow: UIWindow? {
        connectedScenes
            .compactMap { ($0 as? UIWindowScene)?.keyWindow }
            .first
    }
}
