import Observation
import SwiftUI

/// How far a finger has pulled the closed card down or the inspector aside.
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
