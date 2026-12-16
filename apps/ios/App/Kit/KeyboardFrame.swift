import SwiftUI
import UIKit

/// The keyboard as a window sees it. Its notifications give the end frame in
/// screen coordinates, which aren't a window's on a Duo open wide or in a
/// scene that doesn't fill the screen, and its height isn't how much of the
/// window it covers (a floating or undocked keyboard covers less, or nothing).
nonisolated enum KeyboardFrame {
    /// How much of `bounds` the keyboard covers, from its top edge down:
    /// 0 while it's hidden or below them.
    static func overlap(_ frame: CGRect, in bounds: CGRect) -> CGFloat {
        frame.isEmpty ? 0 : max(0, bounds.maxY - frame.minY)
    }
}
