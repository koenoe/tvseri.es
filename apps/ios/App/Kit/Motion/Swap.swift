import SwiftUI

/// The web's swap (`components/motion/swap.ts`): something that replaces
/// something else in place (a status line, a button's label) rises 6 pt as
/// it fades in over 200 ms ease-out, and the one it replaces fades out in
/// 120 ms. Reduce Motion: the fades stay, nothing rises.
enum Swap {
    /// `SWAP_FROM.y`.
    static let rise: CGFloat = 6
    /// `SWAP_IN`'s and `SWAP_OUT`'s lengths, for a swap drawn frame by frame
    /// (`PageSwap.frame(at:reduceMotion:)`).
    static let arriveDuration = 0.2
    static let leaveDuration = 0.12
    /// `SWAP_IN`.
    static let arrive = Animation.easeOut(duration: arriveDuration)
    /// `SWAP_OUT`.
    static let leave = Animation.easeOut(duration: leaveDuration)

    /// The transition a swapped part takes: in with the rise, out with the fade.
    static func transition(reduceMotion: Bool) -> AnyTransition {
        .asymmetric(
            insertion: (reduceMotion ? AnyTransition.opacity : .opacity.combined(with: .offset(y: rise))).animation(arrive),
            removal: .opacity.animation(leave)
        )
    }
}
