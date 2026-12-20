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
