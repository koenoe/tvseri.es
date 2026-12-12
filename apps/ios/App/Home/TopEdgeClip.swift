import SwiftUI

/// Clips only above the physical top of the screen (`y >= -topInset`) so
/// Spotlight bleeds edge-to-edge behind the status bar while scrolled-off Home
/// views never leak above the screen during UIKit's zoom scale-down, and
/// trailing art/rows bleed freely under Duo's vertical bar.
nonisolated struct TopEdgeClip: Shape {
    let topInset: CGFloat

    func path(in rect: CGRect) -> Path {
        Path(CGRect(x: -200, y: -topInset, width: rect.width + 400, height: rect.height + topInset + 200))
    }
}
