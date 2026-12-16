import Core
import SwiftUI

/// The cover's stage: the step on screen between its two bars (the top row
/// and the foot, each a `safeAreaBar`, so the step scrolls under both with
/// the system's soft edge) over the cover's ground, and the moves between
/// steps: Start, Back, Continue and the swipe.
struct WelcomeCoverStage: View {
    let run: WelcomeRun
    /// The art the ground follows.
    let art: WelcomeArt
    let isOffline: Bool
    let onArt: (WelcomeArt) -> Void
    let onClose: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stepDirection = WelcomeStepDirection()
    @State private var hasNavigated = false

    private var session: WelcomeSession { run.session }

    var body: some View {
        ZStack {
            stepContent
        }
        .animation(hasNavigated ? stepAnimation : nil, value: session.flow.index)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(.rect)
        .welcomeStepSwipe(run: run, onBack: goBack, onForward: advanceOrClose)
        .safeAreaBar(edge: .top, spacing: 0) {
            if WelcomeCoverTopBar.shows(run) {
                WelcomeCoverTopBar(run: run, isOffline: isOffline, onBack: goBack, onLater: onClose)
            }
        }
        .safeAreaBar(edge: .bottom, spacing: 0) {
            if !session.flow.isOpening, let welcome = session.welcome {
                WelcomeBottomBar(welcome: welcome, run: run, onPrimary: primary, onFinished: onClose)
                    .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
            }
        }
        .scrollEdgeEffectStyle(.soft, for: [.top, .bottom])
        .overlay(alignment: .top) { openingChrome }
        .background {
            WelcomeCoverBackground(
                backdrop: art.backdrop,
                colorHex: art.color ?? "",
                showsIntro: session.flow.isOpening && (run.startPart == nil || session.welcome != nil)
            )
        }
        .containerBackground(.clear, for: .navigation)
        .animation(stepAnimation, value: session.flow.isOpening)
    }

    @ViewBuilder
    private var stepContent: some View {
        if let welcome = session.welcome {
            WelcomeStepContent(welcome: welcome, run: run, onStart: start, onAdvance: advanceOrClose, onFocusArt: onArt)
                .id(session.flow.index ?? -1)
                .transition(hasNavigated ? stepTransition : .identity)
        } else if session.failed {
            WelcomeLoadFailed(run: run, onClose: onClose)
        } else {
            WelcomeLoadingSkeleton(startPart: run.startPart)
        }
    }

    /// The opening's `Later`, floating over the full-bleed art: the opening
    /// has no bar, so nothing reserves room above it.
    @ViewBuilder
    private var openingChrome: some View {
        if let welcome = session.welcome, session.flow.isOpening {
            WelcomeTopChrome(step: nil, laterLabel: welcome.actions.later, showsLater: true, placement: .floating, onBack: {}, onLater: onClose)
                .transition(.opacity)
        }
    }

    // MARK: Moving between steps

    /// A critically damped spring, so a swipe that reverses mid-slide picks
    /// the steps up where they are; Reduce Motion crossfades.
    private var stepAnimation: Animation {
        reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.32, bounce: 0)
    }

    private var stepTransition: AnyTransition {
        reduceMotion ? .opacity : AnyTransition(WelcomeStepSlideTransition(direction: stepDirection, distance: 28))
    }

    private func start() {
        move(1) { _ = session.flow.advance() }
    }

    private func primary() {
        if session.flow.part == .username {
            run.usernameAction.triggerSubmit()
        } else {
            advanceOrClose()
        }
    }

    private func goBack() {
        move(-1) { session.flow.back() }
    }

    private func advanceOrClose() {
        move(1) {
            if !session.flow.advance() { onClose() }
        }
    }

    /// A step change in `sign`'s direction, sliding from then on.
    private func move(_ sign: CGFloat, _ change: () -> Void) {
        hasNavigated = true
        stepDirection.sign = sign
        withAnimation(stepAnimation, change)
    }
}
