import SwiftUI
import UIKit

/// A profile page's own text field (Library's Find) and the keyboard. The app
/// ignores the keyboard's safe area from the window down (so Search's keyboard
/// never moves the page behind it, `WindowLayout`, `ShellView`), which also
/// lets the keyboard cover a page's own field. While that field has focus, the
/// shell gives the scroll content the keyboard's height below it and scrolls
/// the field into the part the keyboard leaves.
enum ProfilePageField {
    static let id = "profile-page-field"

    /// Where the revealed field sits: in the upper part of what the keyboard leaves.
    static let anchor = UnitPoint(x: 0.5, y: 0.3)

    /// The keyboard's height as it shows, 0 as it hides.
    static func keyboardHeight(_ note: Notification) -> CGFloat {
        guard note.name == UIResponder.keyboardWillShowNotification,
              let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect
        else { return 0 }
        return frame.height
    }
}
