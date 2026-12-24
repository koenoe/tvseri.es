import UIKit

extension UIView {
    /// This view and every one under it of `type`, parents before their
    /// subviews, back to front.
    func descendants<View: UIView>(_ type: View.Type) -> [View] {
        ((self as? View).map { [$0] } ?? []) + subviews.flatMap { $0.descendants(type) }
    }

    /// The first text field drawn.
    var firstTextField: UITextField? { descendants(UITextField.self).first }
}
