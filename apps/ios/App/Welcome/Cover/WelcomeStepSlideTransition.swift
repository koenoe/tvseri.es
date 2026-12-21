import SwiftUI

/// How the welcome moves between its steps, the opening included, forward
/// and back: what was there goes at once and what comes slides in, so two
/// pages are never seen through each other (owner, 21 Dec).
@MainActor
enum WelcomeStepMotion {
    /// How far aside a step starts.
    static let distance: CGFloat = 28

    /// A critically damped spring, so a swipe mid-slide goes on from
    /// there; Reduce Motion only fades in.
    static func animation(reduceMotion: Bool) -> Animation {
        reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.32, bounce: 0)
    }

    static func transition(_ direction: WelcomeStepDirection, reduceMotion: Bool) -> AnyTransition {
        .asymmetric(
            insertion: reduceMotion ? .opacity : AnyTransition(WelcomeStepSlideTransition(direction: direction, distance: distance)),
            removal: .identity
        )
    }
}

/// The direction of the last step change, read by the arriving step's
/// transition as it runs.
@MainActor
final class WelcomeStepDirection {
    var sign: CGFloat = 1
}

/// The web's `PageSlide`: the arriving step slides in from the side it comes
/// from, fading in.
struct WelcomeStepSlideTransition: Transition {
    let direction: WelcomeStepDirection
    let distance: CGFloat

    func body(content: Content, phase: TransitionPhase) -> some View {
        content
            .opacity(phase.isIdentity ? 1 : 0)
            .offset(x: phase.isIdentity ? 0 : direction.sign * distance)
    }
}
