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

    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var hasNavigated = false
    @State private var firstStepPlaced = false

    private var session: WelcomeSession { run.session }

    var body: some View {
        steps
            .overlay {
                if opening, let welcome = session.welcome {
                    WelcomeIntroView(welcome: welcome, top: session.top, onStart: start)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .contentShape(.rect)
                        .welcomeStepSwipe(run: run, onBack: goBack, onForward: advanceOrClose)
                        .transition(stepTransition)
                }
            }
            .overlay(alignment: .top) { openingChrome }
            .background {
                WelcomeCoverBackground(
                    backdrop: art.backdrop,
                    colorHex: art.color ?? "",
                    // A failed load stands on the steps' ground.
                    showsIntro: run.onOpening && run.phase != .failed
                )
            }
            // No implicit animation on the opening: Start and Back animate in
            // `move`, and an answer that lands on a step (the flow's steps
            // arriving) swaps its skeleton in place, never springing the foot
            // and the row in over it.
            .containerBackground(.clear, for: .navigation)
            // The first step takes its place once the cover has risen
            .onPresentationSettled { firstStepPlaced = true }
            // The connect step's answer read a step ahead, so it is in memory
            // when that step slides in: landing mid-push, its list was built
            // inside the slide (up to 97 ms frames, 17 Dec)
            .task(id: session.flow.index) {
                guard nextPart == .history else { return }
                await run.settings.loadWelcomeHistory(model)
            }
    }

    private var opening: Bool { run.phase == .loaded && session.flow.isOpening }

    /// The flow the steps and their bars draw: the run's own, or on the
    /// opening the first step, in place unseen behind it. Start then only
    /// moves what is already drawn: building the step, its glass and its
    /// foot held the press for four frames (owner's recording, 21 Dec).
    private var drawnFlow: WelcomeFlow? {
        guard session.flow.isOpening else { return session.flow }
        guard firstStepPlaced else { return nil }
        var first = session.flow
        return first.advance() ? first : nil
    }

    /// The step on screen between its bars.
    private var steps: some View {
        let waits = opening && firstStepPlaced
        let aside: CGFloat = waits && !reduceMotion ? WelcomeStepMotion.distance : 0
        let below: CGFloat = waits && !reduceMotion ? 120 : 0
        return ZStack {
            stepContent
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(.rect)
        .welcomeStepSwipe(run: run, onBack: goBack, onForward: advanceOrClose)
        // The steps' move for a step already in place: in with the slide,
        // gone at once. Not 0: drawn all the same, so its first real frame
        // costs nothing
        .animation(waits ? nil : stepAnimation) { step in
            step.offset(x: aside).opacity(waits ? 0.001 : 1)
        }
        .safeAreaBar(edge: .top, spacing: 0) {
            // A step's row: on a step, or while one loads or failed; the
            // opening has none.
            if !run.onOpening || drawnFlow != nil {
                WelcomeCoverTopBar(run: run, flow: drawnFlow, isOffline: isOffline, onBack: goBack, onLater: onClose)
                    // In place, so Set up later never moves
                    .opacity(waits ? 0.001 : 1)
            }
        }
        .safeAreaBar(edge: .bottom, spacing: 0) {
            if let drawnFlow, drawnFlow.index != nil, let welcome = session.welcome {
                WelcomeBottomBar(welcome: welcome, run: run, flow: drawnFlow, onPrimary: primary)
                    // Rises from under the edge
                    .visualEffect { view, _ in view.offset(y: below) }
                    .opacity(waits && reduceMotion ? 0.001 : 1)
                    .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
            } else if run.phase == .failed {
                // Try again where Continue sits: the start step's skeleton
                // foot, its primary live and its other ghosts unseen.
                WelcomeSkeletonFoot(leading: WelcomeSkeletonFoot.Leading(run.startPart), retry: (model.config.welcome.tryAgain, retry))
            }
        }
        .scrollEdgeEffectStyle(.soft, for: [.top, .bottom])
        // The top bar starts at the window's top, so it holds its whole row
        // held tall too, inside the status bar (`WelcomeTopChrome`)
        .ignoresSafeArea(.container, edges: .top)
        .allowsHitTesting(!waits)
        .accessibilityHidden(waits)
    }

    /// The step a Continue leads to; the opening's is the first
    private var nextPart: SetupPart? {
        let steps = session.flow.steps
        let next = session.flow.index.map { $0 + 1 } ?? 0
        return steps.indices.contains(next) ? steps[next] : nil
    }

    @ViewBuilder
    private var stepContent: some View {
        switch run.phase {
        case .loaded:
            if let welcome = session.welcome, let drawnFlow {
                WelcomeStepContent(part: drawnFlow.part, welcome: welcome, run: run, onAdvance: advanceOrClose, onFocusArt: onArt)
                    .welcomeStepArrives(hasNavigated ? run.stepSign : nil)
                    .replacedAtOnce(id: drawnFlow.index)
            }
        case .failed:
            WelcomeLoadFailed()
        case .loading:
            WelcomeLoadingSkeleton(startPart: run.startPart)
        }
    }

    /// The opening's `Later`, floating over the full-bleed art: the opening
    /// has no bar, so nothing reserves room above it. Loading or failed, the
    /// config's word on the same line.
    @ViewBuilder
    private var openingChrome: some View {
        if run.onOpening {
            WelcomeTopChrome(
                step: nil,
                laterLabel: session.welcome?.actions.later ?? model.config.welcome.later,
                showsLater: true,
                placement: .floating,
                onBack: {},
                onLater: onClose
            )
            .ignoresSafeArea(.container, edges: .top)
            .frame(maxWidth: .infinity, alignment: .top)
            .transition(.opacity)
        }
    }

    // MARK: Moving between steps

    private var stepAnimation: Animation {
        WelcomeStepMotion.animation(reduceMotion: reduceMotion)
    }

    private var stepTransition: AnyTransition {
        WelcomeStepMotion.transition(run.stepSign, reduceMotion: reduceMotion)
    }

    /// Reads the welcome again: the first load's skeleton until it lands.
    private func retry() {
        Task { await session.load(model: model) }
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
        // The first step stays mounted behind the opening, including its fields.
        UIApplication.shared.activeKeyWindow?.endEditing(true)
        hasNavigated = true
        run.stepSign = sign
        withAnimation(stepAnimation, change)
    }
}
