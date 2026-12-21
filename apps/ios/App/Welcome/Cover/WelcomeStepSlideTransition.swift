import SwiftUI

/// How the welcome moves between its steps, on one spring. Two steps share
/// their ground, so one gives way to the next in place; the opening has art
/// of its own, so it leaves whole, as a page, with nothing fading through
/// it (owner, 21 Dec).
@MainActor
enum WelcomeStepMotion {
    /// A critically damped spring, so a swipe that reverses mid-slide picks
    /// the steps up where they are; Reduce Motion crossfades.
    static func animation(reduceMotion: Bool) -> Animation {
        reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.32, bounce: 0)
    }

    static func transition(_ direction: WelcomeStepDirection, reduceMotion: Bool) -> AnyTransition {
        reduceMotion ? .opacity : AnyTransition(WelcomeStepSlideTransition(direction: direction, distance: 28))
    }

    /// The opening's words, wordmark and art: off to the left together, and
    /// back from there.
    static func opening(_ page: WelcomeOpeningPage, reduceMotion: Bool) -> AnyTransition {
        reduceMotion ? .opacity : AnyTransition(WelcomeOpeningTransition(page: page))
    }
}

/// The direction of the last step change, read by the leaving and arriving
/// steps' transitions as they run, so a reversal mid-slide sends the
/// leaving step out the new way.
@MainActor
final class WelcomeStepDirection {
    var sign: CGFloat = 1
}

/// How the opening leaves, read by its parts' transitions as they run (as
/// `WelcomeStepDirection`): a view keeps the transition it came in with.
@MainActor
final class WelcomeOpeningPage {
    /// The cover's full width, one number for every part, so they leave as
    /// one page whatever safe area each is laid out in.
    var width: CGFloat = 0
    /// Between the opening and the first step; an answer that lands or
    /// fails under it fades instead.
    var slides = false
}

struct WelcomeOpeningTransition: Transition {
    let page: WelcomeOpeningPage

    func body(content: Content, phase: TransitionPhase) -> some View {
        content
            .offset(x: phase.isIdentity || !page.slides ? 0 : -page.width)
            .opacity(phase.isIdentity || page.slides ? 1 : 0)
    }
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
