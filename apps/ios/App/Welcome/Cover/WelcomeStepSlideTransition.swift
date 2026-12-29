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

    /// The opening's own, for a view that comes and goes with it: slides in
    /// from the side it comes from, fading in. `sign`: 1 forward, -1 back.
    static func transition(_ sign: CGFloat, reduceMotion: Bool) -> AnyTransition {
        .asymmetric(
            insertion: reduceMotion ? .opacity : AnyTransition(PageSlideTransition(offset: sign * distance)),
            removal: .identity
        )
    }
}

extension View {
    /// A step arriving (the web's `PageSlide`): from the side it comes from,
    /// fading in. `sign`: 1 forward, -1 back, nil in place from its first
    /// frame. The step it replaces: `replacedAtOnce(id:)`.
    func welcomeStepArrives(_ sign: CGFloat?, inCard: Bool = false) -> some View {
        modifier(WelcomeStepArrival(sign: sign, inCard: inCard))
    }
}

private struct WelcomeStepArrival: ViewModifier {
    let sign: CGFloat?
    let inCard: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var arrived: Bool

    init(sign: CGFloat?, inCard: Bool) {
        self.inCard = inCard
        self.sign = sign
        _arrived = State(initialValue: sign == nil)
    }

    func body(content: Content) -> some View {
        // A full step's travel puts the outer chips beyond the glass.
        let distance = inCard ? Spacing.s16 : WelcomeStepMotion.distance
        let aside = arrived || reduceMotion ? 0 : (sign ?? 0) * distance

        // The card keeps its picture. Starting at zero would show just
        // that picture for a frame after removing the previous page.
        let initial = inCard ? (reduceMotion ? 0.5 : 1.0) : 0.0
        content
            .offset(x: aside)
            .opacity(arrived ? 1 : initial)
            .onAppear {
                withAnimation(WelcomeStepMotion.animation(reduceMotion: reduceMotion)) { arrived = true }
            }
    }
}
