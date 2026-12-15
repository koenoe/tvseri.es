import Core
import SwiftUI

/// The full-screen welcome (Final · D · Stage): a full-bleed opening styled
/// like `SignedOutScreen`, then the server's steps one at a time, each saving
/// as it goes. The top row and the foot are the steps' bars
/// (`safeAreaBar`), so their scroll views fade under them with the system's
/// soft edge, and one horizontal grid runs through the row, the step and
/// the foot in every pose.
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
    @Namespace private var posterZoom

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
                        .navigationTransition(.zoom(sourceID: target.tile.seriesId, in: posterZoom))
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
        .overlay(alignment: .top) { topChrome }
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
                posterZoom: posterZoom,
                onStart: start,
                onAdvance: advanceOrClose,
                onFocusArt: setArt
            )
            .id(session.flow.index ?? -1)
            .transition(hasNavigated ? stepTransition : .identity)
        } else if session.failed {
            VStack(spacing: Spacing.s16) {
                // No answer, so no server words: the app's own failed line,
                // as every screen's first read words it.
                RetryLine(message: "Welcome didn’t load.") {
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

    /// The room the top row covers on a step (the row itself floats over
    /// it on the hardware's line), and the offline line under it.
    @ViewBuilder
    private var topBar: some View {
        if !session.flow.isOpening, session.welcome != nil || run.startPart != nil {
            VStack(spacing: Spacing.s8) {
                Color.clear
                    .frame(height: WelcomeTopChrome.reserved(pose: pose, windowSafeTop: windowSafeTop, cameraLine: windowCameraLine))
                if isOffline {
                    WelcomeOfflineBanner(text: "You’re offline. Reconnect to save your picks.")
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

    @ViewBuilder
    private var topChrome: some View {
        if let welcome = session.welcome {
            if session.flow.isOpening {
                WelcomeTopChrome(
                    step: nil,
                    laterLabel: laterLabel(welcome),
                    laterAccessibilityLabel: welcome.actions.later,
                    showsLater: true,
                    onBack: {},
                    onLater: onClose
                )
                .transition(.opacity)
            } else if let index = session.flow.index {
                WelcomeTopChrome(
                    step: WelcomeTopChrome.Step(
                        index: index,
                        total: session.flow.steps.count,
                        label: session.flow.stepLabel ?? "",
                        canGoBack: session.flow.canGoBack,
                        backLabel: welcome.actions.back
                    ),
                    laterLabel: laterLabel(welcome),
                    laterAccessibilityLabel: welcome.actions.later,
                    showsLater: !session.flow.isLast,
                    onBack: goBack,
                    onLater: onClose
                )
                .transition(.opacity)
            }
        } else if !session.failed, let skeleton = WelcomeLoadingSkeleton.stepIndex(for: run.startPart) {
            WelcomeStepIndicator(index: skeleton.index, total: skeleton.total, label: "Step \(skeleton.index + 1) of \(skeleton.total)")
                .allowsHitTesting(false)
                .frame(height: SheetClose.diameter)
                .padding(.top, WelcomeTopChrome.top(pose: pose, windowSafeTop: windowSafeTop, cameraLine: windowCameraLine))
                .ignoresSafeArea(.container, edges: .top)
                .frame(maxWidth: .infinity, alignment: .top)
                .transition(.opacity)
        }
    }

    private func laterLabel(_ welcome: Welcome) -> String {
        pose == .closed ? "Later" : welcome.actions.later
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
                guard !run.search.isFocused, !railScrollGuard.shouldBlockSwipe else { return }
                let dx = value.translation.width
                let dy = value.translation.height
                let predicted = value.predictedEndTranslation.width
                guard abs(dx) > abs(dy) * 1.5, abs(dx) >= 56 || abs(predicted) >= 96 else { return }
                if dx > 0, session.flow.canGoBack {
                    swipeHaptic &+= 1
                    goBack()
                } else if dx < 0, session.flow.canSwipeForward {
                    if session.flow.part == .username {
                        guard !run.usernameAction.disabled else { return }
                        swipeHaptic &+= 1
                        run.usernameAction.triggerSubmit()
                    } else {
                        swipeHaptic &+= 1
                        advanceOrClose()
                    }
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
