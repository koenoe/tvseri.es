import UIKit

/// What a page has over the tabs: its sheet, a sign-in's web view, a
/// question. Each is the page's own, so the shell closes them as UIKit shows
/// them, and SwiftUI clears the binding each came from
/// (`TappedMessageTests`).
enum WindowPresentations {
    static func close() {
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
            for case let root? in scene.windows.map(\.rootViewController) where root.presentedViewController != nil {
                root.dismiss(animated: false)
            }
        }
    }
}
