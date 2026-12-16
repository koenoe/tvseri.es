import Core
import SwiftUI

/// The full-screen welcome (Final · D · Stage): a full-bleed opening styled
/// like `SignedOutScreen`, then the server's steps one at a time, each saving
/// as it goes. The top row and the foot are the steps' bars
/// (`safeAreaBar`, each holding its controls), so their scroll views fade
/// under both with the system's soft edge, and one horizontal grid runs
/// through the row, the step and the foot in every pose.
///
/// Its state lives in the run (`WelcomeRun`), made once where the cover is
/// presented; the search lives in its own model, so typing never redraws
/// this view.
struct WelcomeCover: View {
    let run: WelcomeRun
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var focusArt: WelcomeArt?
    @State private var stepDirection = WelcomeStepDirection()
    @State private var hasNavigated = false
    @State private var swipeHaptic = 0
    @State private var railScrollGuard = WelcomeRailScrollGuard()
    @State private var isOffline = false

    private var session: WelcomeSession { run.session }

    var body: some View {
        stage
            .ignoresSafeArea(.container, edges: ignoredSides)
            .overlay(alignment: .topLeading) {
                if session.flow.isOpening, session.welcome != nil || (!session.failed && run.startPart == nil) {
                    FloatingWordmark()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .ignoresSafeArea(.container, edges: .top)
                        .transition(.opacity)
                }
            }
            .duoOverlays(
                run.cardPresenter,
                sheet: { target in
                    WelcomeCardOverlayContent(target: target, run: run, onBackdrop: setArt)
                        .environment(\.toastCenter, run.toast)
                },
                cardHeader: { _ in EmptyView() },
                cardBody: { target, maxContentHeight in
                    WelcomeCardOverlayContent(target: target, run: run, onClose: closeCard, maxCardHeight: maxContentHeight, onBackdrop: setArt)
                },
                cardFill: { target, _ in Color(ink: target.tile.backdropColor ?? "") },
                panels: { panel in
                    WideModalOverlay(item: panel, onClose: closeCard) { target in
                        WelcomeCardOverlayContent(target: target, run: run, onClose: closeCard, onBackdrop: setArt)
                    } background: { target in
                        Color(ink: target.tile.backdropColor ?? "")
                    }
                }
            )
            .overlay {
                ToastOverlay(
                    center: run.toast,
                    horizontalPadding: WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide),
                    wideAlignment: .trailing,
                    fillsClosedWidth: true
                )
                .ignoresSafeArea(.container, edges: ignoredSides)
            }
            .environment(\.toastCenter, run.toast)
            .environment(\.pageGroundSource, PageGroundSource(pageInk))
            .environment(\.welcomeRailScrollGuard, railScrollGuard)
            // A full-screen cover over the tabs: no vertical bar to clear.
            .environment(\.drawsSideBar, false)
            .preferredColorScheme(.dark)
            .onChange(of: session.flow.part) { run.search.reset() }
            .task {
                async let opened: Void = model.welcomeOpened()
                async let loaded: Void = session.load(model: model)
                async let services: Void = run.settings.loadServices(model)
                _ = await (opened, loaded, services)
            }
            .task {
                for await offline in WelcomeOfflineBanner.offlineStream() {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        isOffline = offline
                    }
                }
            }
    }

    /// Open wide and closed upright the stage runs under the side bars,
    /// full bleed; held tall the bars are at the top and foot, and closed on
    /// its side the safe area keeps the step off the camera.
    private var ignoredSides: Edge.Set {
        switch pose {
        case .tall: []
        case .wide: kitWide ? .horizontal : []
        case .closed: .horizontal
        }
    }

    private var stage: some View {
        ZStack {
            stepContent
        }
        .animation(hasNavigated ? stepAnimation : nil, value: session.flow.index)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(.rect)
        .simultaneousGesture(stepSwipe)
        .sensoryFeedback(.selection, trigger: swipeHaptic)
        .safeAreaBar(edge: .top, spacing: 0) { topBar }
        .safeAreaBar(edge: .bottom, spacing: 0) { bottomBar }
        .scrollEdgeEffectStyle(.soft, for: [.top, .bottom])
        .overlay(alignment: .top) { openingChrome }
        .background {
            WelcomeCoverBackground(
                backdrop: activeArt.backdrop,
                colorHex: activeArt.color ?? "",
                showsIntro: run.startPart == nil || (session.welcome != nil && session.flow.isOpening),
                isOpening: session.flow.isOpening
            )
        }
        .containerBackground(.clear, for: .navigation)
        .animation(stepAnimation, value: session.flow.isOpening)
    }

    @ViewBuilder
    private var stepContent: some View {
        if let welcome = session.welcome {
            WelcomeStepContent(
                welcome: welcome,
                run: run,
                onStart: start,
                onAdvance: advanceOrClose,
                onFocusArt: setArt
            )
            .id(session.flow.index ?? -1)
            .transition(hasNavigated ? stepTransition : .identity)
        } else if session.failed {
            VStack(spacing: Spacing.s16) {
                // No answer, so the config's words for it.
                RetryLine(message: "\(model.config.welcome.failed)") {
                    await session.load(model: model)
                }
                Button(String(localized: .close), action: onClose)
                    .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            }
            .padding(Spacing.page)
        } else {
            WelcomeLoadingSkeleton(startPart: run.startPart)
        }
    }

    // MARK: Bars

    /// A step's top row, in the room it covers below the safe top, and the
    /// offline line under it. The row is the bar's own content, so the
    /// system's soft edge rises behind it as the step scrolls, as under the
    /// foot.
    @ViewBuilder
    private var topBar: some View {
        if !session.flow.isOpening, session.welcome != nil || run.startPart != nil {
            VStack(spacing: Spacing.s8) {
                stepTopRow
                if isOffline, let welcome = session.welcome {
                    WelcomeOfflineBanner(text: welcome.actions.offline)
                        .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
                        .transition(.opacity.combined(with: .move(edge: .top)))
                }
            }
            .padding(.bottom, Spacing.s8)
        }
    }

    @ViewBuilder
    private var bottomBar: some View {
        if !session.flow.isOpening, let welcome = session.welcome {
            WelcomeBottomBar(welcome: welcome, run: run, onPrimary: primary, onFinished: onClose)
                .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
        }
    }

    /// The opening's `Later`, floating over the full-bleed art: the opening
    /// has no bar, so nothing reserves room above it.
    @ViewBuilder
    private var openingChrome: some View {
        if let welcome = session.welcome, session.flow.isOpening {
            WelcomeTopChrome(
                step: nil,
                laterLabel: welcome.actions.later,
                showsLater: true,
                placement: .floating,
                onBack: {},
                onLater: onClose
            )
            .transition(.opacity)
        }
    }

    @ViewBuilder
    private var stepTopRow: some View {
        if let welcome = session.welcome, let index = session.flow.index {
            WelcomeTopChrome(
                step: WelcomeTopChrome.Step(
                    index: index,
                    total: session.flow.steps.count,
                    label: session.flow.stepLabel(welcome.actions) ?? "",
                    canGoBack: session.flow.canGoBack,
                    backLabel: welcome.actions.back
                ),
                laterLabel: welcome.actions.later,
                showsLater: !session.flow.isLast,
                placement: .bar,
                onBack: goBack,
                onLater: onClose
            )
            .transition(.opacity)
        } else if session.welcome == nil, !session.failed, let skeleton = WelcomeLoadingSkeleton.stepIndex(for: run.startPart) {
            // The same row as the loaded step's, Back included, so the dots
            // never move as the answer lands; nothing in it acts yet, and
            // Later waits for the server's word.
            WelcomeTopChrome(
                step: WelcomeTopChrome.Step(
                    index: skeleton.index,
                    total: skeleton.total,
                    // Hidden from VoiceOver until the answer brings its words
                    label: "",
                    canGoBack: true,
                    backLabel: ""
                ),
                laterLabel: "",
                showsLater: false,
                placement: .bar,
                onBack: {},
                onLater: {}
            )
            .allowsHitTesting(false)
            .accessibilityHidden(true)
            .transition(.opacity)
        } else {
            // No row (a failed load): its room stays, as with a row.
            Color.clear
                .frame(height: WelcomeTopChrome.reserved(pose: pose, windowSafeTop: windowSafeTop, cameraLine: windowCameraLine))
        }
    }

    // MARK: Ground

    private var activeArt: WelcomeArt {
        let top = WelcomeArt(backdrop: session.top?.backdrop ?? "", color: session.top?.backdropColor)
        if session.flow.isOpening || session.flow.part == .services { return top }
        return focusArt ?? top
    }

    private var pageInk: Color {
        let hex = activeArt.color ?? ""
        return hex.isEmpty ? Color(.ground) : Color(ink: hex)
    }

    private func setArt(_ art: WelcomeArt) {
        focusArt = art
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

    /// A deliberate horizontal swipe across the stage: right goes back, left
    /// forward over steps already seen. It yields to a rail's own scroll and
    /// to a focused search.
    private var stepSwipe: some Gesture {
        DragGesture(minimumDistance: 24, coordinateSpace: .global)
            .onEnded { value in
                let action = WelcomeSwipe.decide(
                    translation: value.translation,
                    predicted: value.predictedEndTranslation,
                    canGoBack: session.flow.canGoBack,
                    canSwipeForward: session.flow.canSwipeForward,
                    searchFocused: run.search.isFocused,
                    railBlocking: railScrollGuard.shouldBlockSwipe,
                    usernameDisabled: run.usernameAction.disabled,
                    isUsername: session.flow.part == .username
                )
                guard let action else { return }
                swipeHaptic &+= 1
                switch action {
                case .back: goBack()
                case .forward: advanceOrClose()
                case .submitUsername: run.usernameAction.triggerSubmit()
                }
            }
    }

    private func start() {
        hasNavigated = true
        stepDirection.sign = 1
        withAnimation(stepAnimation) {
            _ = session.flow.advance()
        }
    }

    private func primary() {
        if session.flow.part == .username {
            run.usernameAction.triggerSubmit()
        } else {
            advanceOrClose()
        }
    }

    private func goBack() {
        hasNavigated = true
        stepDirection.sign = -1
        withAnimation(stepAnimation) {
            session.flow.back()
        }
    }

    private func advanceOrClose() {
        hasNavigated = true
        stepDirection.sign = 1
        withAnimation(stepAnimation) {
            if !session.flow.advance() {
                onClose()
            }
        }
    }

    private func closeCard() {
        run.cardPresenter.close()
    }
}
