import SwiftUI

/// How the welcome moves between its steps, the opening included: every
/// part that comes or goes with a step takes this one animation and
/// transition, so Start looks like every Continue (owner, 21 Dec).
@MainActor
enum WelcomeStepMotion {
    /// How far aside a step starts.
    static let distance: CGFloat = 28

    /// A critically damped spring, so a swipe that reverses mid-slide picks
    /// the steps up where they are; Reduce Motion crossfades.
    static func animation(reduceMotion: Bool) -> Animation {
        reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.32, bounce: 0)
    }

    static func transition(_ direction: WelcomeStepDirection, reduceMotion: Bool) -> AnyTransition {
        reduceMotion ? .opacity : AnyTransition(WelcomeStepSlideTransition(direction: direction, distance: distance))
    }
}

/// The direction of the last step change, read by the leaving and arriving
/// steps' transitions as they run, so a reversal mid-slide sends the
/// leaving step out the new way.
@MainActor
final class WelcomeStepDirection {
    var sign: CGFloat = 1
}

/// The web's `PageSlide`: the arriving step slides in from the side it came
/// from, the leaving one a shorter way out, both fading.
struct WelcomeStepSlideTransition: Transition {
    let direction: WelcomeStepDirection
    let distance: CGFloat

    func body(content: Content, phase: TransitionPhase) -> some View {
        let sign = direction.sign
        let offset: CGFloat = switch phase {
        case .identity: 0
        case .willAppear: sign * distance
        case .didDisappear: -sign * distance * 0.65
        }
        content
            .opacity(phase.isIdentity ? 1 : 0)
            .offset(x: offset)
    }
}
