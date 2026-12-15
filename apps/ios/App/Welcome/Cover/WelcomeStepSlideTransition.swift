import SwiftUI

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
