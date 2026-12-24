import Observation
import SwiftUI

/// How far a finger has pulled the closed card or Search down, or the
/// inspector aside.
/// An object of its own, so tracking at 120 Hz re-runs only what reads
/// `offset` (the scrim, the card's place), never the card's body.
@MainActor
@Observable
final class OverlayDrag {
    private(set) var offset: CGFloat = 0
    @ObservationIgnored private(set) var isHeld = false

    func pull(to offset: CGFloat) {
        isHeld = true
        self.offset = offset
    }

    /// The finger let go: the release decides where the card goes.
    func release() {
        isHeld = false
    }

    func putBack() {
        isHeld = false
        offset = 0
    }

    /// The gesture is over, however it ended. iOS can take the touch away
    /// (a call, a swipe up to the app switcher) without `onEnded`, and a pull
    /// nobody let go of goes back.
    func gestureStopped(_ animation: Animation?) {
        guard isHeld else { return }
        withAnimation(animation) { putBack() }
    }
}

/// Moves an overlay with the finger. A modifier, so each frame of a drag
/// moves what was already built.
struct FollowsDrag: ViewModifier {
    let drag: OverlayDrag
    let axis: Axis

    func body(content: Content) -> some View {
        content.offset(x: axis == .horizontal ? drag.offset : 0, y: axis == .vertical ? drag.offset : 0)
    }
}

/// The dim behind an overlay a swipe closes: it clears as the overlay goes,
/// gone once it's `clearAfter` away.
struct DragScrim: View {
    let drag: OverlayDrag
    let clearAfter: CGFloat
    let onClose: () -> Void

    var body: some View {
        DismissScrim(opacity: 0.28 * max(0, 1 - max(0, drag.offset) / clearAfter), onClose: onClose)
    }
}
