import Core
import Network
import SwiftUI

/// Full-screen Welcome cover (Final · D · Stage): full-bleed opening styled
/// like `SignedOutScreen`, then the server's five steps one at a time, each
/// saving as it goes. Shares one horizontal layout grid across top chrome,
/// step content, and the floating bottom bar on every pose.
struct WelcomeCover: View {
    let startPart: SetupPart?
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var session: WelcomeSession
    @State private var settingsData: SettingsData
    @State private var servicesEditor = ServicesEditor()
    @State private var toast = ToastCenter()
    @State private var usernameAction = WelcomeUsernameAction()
    @State private var focusArt: (backdrop: String, color: String?)?
    @State private var stepDirection = WelcomeStepDirection()
    @State private var hasNavigated = false
    @State private var swipeHaptic = 0
    @State private var railScrollGuard = WelcomeRailScrollGuard()
    @State private var cardPresenter = OverlayPresenter<WelcomeCardOverlay>()
    @State private var gridQuery = ""
    @State private var isOffline = false
    @State private var dismissing = false
    @FocusState private var gridSearchFocused: Bool
    @Namespace private var posterZoom

    init(startPart: SetupPart?, model: AppModel? = nil, onClose: @escaping () -> Void) {
        self.startPart = startPart
        self.onClose = onClose
        let initialSession = WelcomeSession(at: startPart)
        let initialSettings = SettingsData()
        if let model {
            initialSession.paint(model: model)
            initialSettings.paint(model)
        }
        _session = State(initialValue: initialSession)
        _settingsData = State(initialValue: initialSettings)
    }

    private var activeBackdrop: String {
        if session.flow.isOpening || session.flow.part == .services {
            return session.top?.backdrop ?? ""
        }
        return focusArt?.backdrop ?? session.top?.backdrop ?? ""
    }

    private var activeColorHex: String {
        if session.flow.isOpening || session.flow.part == .services {
            return session.top?.backdropColor ?? ""
        }
        return focusArt?.color ?? session.top?.backdropColor ?? ""
    }

    private var pageInk: Color {
        activeColorHex.isEmpty ? Color(.ground) : Color(ink: activeColorHex)
    }

    private var horizontalInset: CGFloat {
        WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide)
    }

    private var introHorizontalInset: CGFloat {
        WelcomeLayout.introHorizontalInset(for: pose)
    }

    var body: some View {
        stageContent
            .ignoresSafeArea(.container, edges: pose == .tall ? [] : .horizontal)
            .overlay(alignment: .topLeading) {
                if session.flow.isOpening, (session.welcome != nil || (!session.failed && startPart == nil)) {
                    FloatingWordmark()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .ignoresSafeArea(.container, edges: .top)
                        .transition(.opacity)
                }
            }
            .duoOverlays(
                cardPresenter,
                toast: nil,
                sheet: { target in
                    if let welcome = session.welcome {
                        WelcomeSeriesCard(
                            part: target.part,
                            tile: target.tile,
                            welcome: welcome,
                            onBackdrop: { backdrop, color in
                                focusArt = (backdrop, color)
                            },
                            onAnswer: { answer, page in
                                Task { await runAnswer(answer, for: target.tile, in: target.part, page: page) }
                            }
                        )
                        .environment(\.toastCenter, toast)
                        .navigationTransition(.zoom(sourceID: target.tile.seriesId, in: posterZoom))
                    }
                },
                cardHeader: { _ in EmptyView() },
                cardBody: { target, maxContentHeight in
                    if let welcome = session.welcome {
                        WelcomeSeriesCard(
                            part: target.part,
                            tile: target.tile,
                            welcome: welcome,
                            onBackdrop: { backdrop, color in
                                focusArt = (backdrop, color)
                            },
                            onAnswer: { answer, page in
                                Task { await runAnswer(answer, for: target.tile, in: target.part, page: page) }
                            },
                            onClose: { cardPresenter.close() },
                            maxCardHeight: maxContentHeight
                        )
                    }
                },
                cardFill: { target, _ in
                    Color(ink: target.tile.backdropColor ?? "")
                },
                panels: { panel in
                    WideModalOverlay(item: panel, onClose: { cardPresenter.close() }) { target in
                        if let welcome = session.welcome {
                            WelcomeSeriesCard(
                                part: target.part,
                                tile: target.tile,
                                welcome: welcome,
                                onBackdrop: { backdrop, color in
                                    focusArt = (backdrop, color)
                                },
                                onAnswer: { answer, page in
                                    Task { await runAnswer(answer, for: target.tile, in: target.part, page: page) }
                                },
                                onClose: { cardPresenter.close() }
                            )
                        }
                    } background: { target in
                        Color(ink: target.tile.backdropColor ?? "")
                    }
                }
            )
            .overlay {
                ToastOverlay(
                    center: toast,
                    horizontalPadding: horizontalInset,
                    wideAlignment: .trailing
                )
                .ignoresSafeArea(.container, edges: pose == .tall ? [] : .horizontal)
            }
            .environment(\.toastCenter, toast)
            .environment(\.pageGroundSource, PageGroundSource(pageInk))
            .environment(\.welcomeRailScrollGuard, railScrollGuard)
            .preferredColorScheme(.dark)
            .onChange(of: session.flow.part) { _, _ in
                gridQuery = ""
                gridSearchFocused = false
            }
            .task {
                async let opened: Void = model.welcomeOpened()
                async let loaded: Void = session.load(model: model)
                async let services: Void = settingsData.loadServices(model)
                _ = await (opened, loaded, services)
            }
            .task {
                for await offline in Self.networkOfflineStream() {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        isOffline = offline
                    }
                }
            }
    }

    private var stageContent: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .contentShape(.rect)
            .simultaneousGesture(stepSwipe)
            .sensoryFeedback(.selection, trigger: swipeHaptic)
            .mask {
                if session.flow.isOpening {
                    Color.white.ignoresSafeArea()
                } else {
                    scrollEdgeMask
                }
            }
            .overlay(alignment: .top) {
                if let welcome = session.welcome {
                    if session.flow.isOpening {
                        introTopChrome(welcome)
                            .transition(.opacity)
                    } else if let index = session.flow.index {
                        VStack(spacing: Spacing.s8) {
                            topChrome(
                                welcome: welcome,
                                index: index,
                                total: session.flow.steps.count,
                                label: session.flow.stepLabel ?? ""
                            )
                            if isOffline {
                                offlineBanner
                                    .transition(.opacity.combined(with: .move(edge: .top)))
                            }
                        }
                        .transition(.opacity)
                    }
                } else if !session.failed, let skeletonIndex = skeletonStepIndex {
                    WelcomeStepIndicator(
                        index: skeletonIndex,
                        total: 5,
                        label: "Step \(skeletonIndex + 1) of 5"
                    )
                    .allowsHitTesting(false)
                    .frame(height: SheetClose.diameter)
                    .padding(.top, topControlTop)
                    .ignoresSafeArea(.container, edges: .top)
                    .frame(maxWidth: .infinity, alignment: .top)
                    .transition(.opacity)
                }
            }
            .overlay(alignment: .bottom) {
                if !session.flow.isOpening, let welcome = session.welcome {
                    bottomActionBar(welcome)
                        .transition(
                            reduceMotion
                                ? .opacity
                                : .move(edge: .bottom).combined(with: .opacity)
                        )
                }
            }
            .background { coverBackground }
            .containerBackground(.clear, for: .navigation)
            .animation(stepAnimation, value: session.flow.isOpening)
    }

    /// Prototype `mask-image` for scrolling steps: scrolling content fades to
    /// transparent behind the top bar and behind the floating bottom pills all
    /// the way to the bottom bezel, letting the blurred atmosphere breathe
    /// cleanly with nothing peeking underneath the pills.
    private var scrollEdgeMask: some View {
        VStack(spacing: 0) {
            Color.clear
                .frame(height: pose == .closed ? topControlTop + SheetClose.diameter + 4 : 60)
            LinearGradient(
                colors: [.clear, .white],
                startPoint: .top,
                endPoint: .bottom
            )
            .frame(height: 28)
            Color.white
            LinearGradient(
                colors: [.white, .clear],
                startPoint: .top,
                endPoint: .bottom
            )
            .frame(height: 52)
            Color.clear
                .frame(height: 54)
        }
        .ignoresSafeArea()
    }

    /// Top inset aligning the 44 pt top chrome row with each pose's hardware /
    /// status anchor (`FloatingWordmark` line on Duo Open Wide, Held Tall, and
    /// Duo Closed; below the top safe area on upright iPhones).
    private var topControlTop: CGFloat {
        switch pose {
        case .wide:
            FloatingWordmark.top(pose: .wide, windowSafeTop: windowSafeTop, height: SheetClose.diameter)
        case .tall:
            FloatingWordmark.top(pose: .tall, windowSafeTop: windowSafeTop, height: SheetClose.diameter)
        case .closed:
            if windowSafeTop > 0 {
                windowSafeTop + Spacing.s6
            } else {
                max(Spacing.s16, (windowCameraLine ?? FloatingWordmark.closedCameraLine) - SheetClose.diameter / 2)
            }
        }
    }

    /// Trailing inset for `Later` / `Set up later`: clears the outer camera
    /// capsule on Duo Closed (`windowSafeTop == 0`), and aligns exactly with
    /// `horizontalInset` (posters, cards & Continue button) on every other pose.
    private var topTrailingInset: CGFloat {
        if pose == .closed && windowSafeTop == 0 {
            return 84
        }
        return horizontalInset
    }

    private func laterGlassPill(label: String, accessibilityLabel: String) -> some View {
        Button(action: onClose) {
            Text(verbatim: label)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.9))
                .padding(.horizontal, Spacing.s16)
                .frame(height: SheetClose.diameter)
                .glassEffect(.regular.interactive(), in: .capsule)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: accessibilityLabel))
    }

    // MARK: Full-bleed Background

    /// Lives in `.background` so artwork never inflates the content's measured
    /// height (which previously pushed the opening `Start` button off-screen).
    /// Keeps `WelcomeGround` mounted underneath `WelcomeIntroBackdrop` so the
    /// blurred ambient image and vertical gradient are already decoded and
    /// painted before tapping `Start` (zero delayed blur/gradient pop-in).
    private var coverBackground: some View {
        ZStack {
            pageInk
                .animation(reduceMotion ? nil : .easeOut(duration: 0.45), value: activeColorHex)

            WelcomeGround(backdrop: activeBackdrop)

            if startPart == nil || (session.welcome != nil && session.flow.isOpening) {
                WelcomeIntroBackdrop(
                    backdrop: activeBackdrop,
                    ground: pageInk
                )
                .opacity(session.flow.isOpening ? 1 : 0)
                .animation(reduceMotion ? nil : .easeOut(duration: 0.45), value: session.flow.isOpening)
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    // MARK: Content

    @ViewBuilder
    private var content: some View {
        ZStack {
            if let welcome = session.welcome {
                stepBody(welcome)
                    .id(session.flow.index ?? -1)
                    .transition(hasNavigated ? stepTransition : .identity)
            } else if session.failed {
                VStack(spacing: Spacing.s16) {
                    RetryLine(message: "Welcome didn’t load.") {
                        await session.load(model: model)
                    }
                    Button("Close", action: onClose)
                        .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                }
                .padding(Spacing.page)
            } else {
                WelcomeLoadingSkeleton(startPart: startPart)
            }
        }
        .animation(hasNavigated ? stepAnimation : nil, value: session.flow.index)
    }

    @ViewBuilder
    private func stepBody(_ welcome: Welcome) -> some View {
        if session.flow.isOpening {
            WelcomeIntroView(
                welcome: welcome,
                top: session.top,
                onStart: {
                    hasNavigated = true
                    stepDirection.sign = 1
                    withAnimation(stepAnimation) {
                        _ = session.flow.advance()
                    }
                }
            )
        } else {
            switch session.flow.part {
            case .services:
                WelcomeServicesStep(
                    welcome: welcome,
                    session: session,
                    settingsData: settingsData,
                    editor: servicesEditor
                )
            case .watching:
                WelcomeGridStep(
                    part: .watching,
                    welcome: welcome,
                    session: session,
                    query: gridQuery,
                    posterZoom: posterZoom,
                    onFocusArt: { backdrop, color in
                        focusArt = (backdrop, color)
                    },
                    onOpenCard: { tile in
                        cardPresenter.open(WelcomeCardOverlay(part: .watching, tile: tile))
                    },
                    onRunAnswer: { answer, tile, page in
                        await runAnswer(answer, for: tile, in: .watching, page: page)
                    }
                )
            case .watched:
                WelcomeGridStep(
                    part: .watched,
                    welcome: welcome,
                    session: session,
                    query: gridQuery,
                    posterZoom: posterZoom,
                    onFocusArt: { backdrop, color in
                        focusArt = (backdrop, color)
                    },
                    onOpenCard: { tile in
                        cardPresenter.open(WelcomeCardOverlay(part: .watched, tile: tile))
                    },
                    onRunAnswer: { answer, tile, page in
                        await runAnswer(answer, for: tile, in: .watched, page: page)
                    }
                )
            case .username:
                WelcomeUsernameStep(
                    welcome: welcome,
                    session: session,
                    action: usernameAction,
                    onSaved: advanceOrClose
                )
            case .history:
                WelcomeHistoryStep(welcome: welcome, session: session)
            case .unknown, nil:
                Color.clear
            }
        }
    }

    // MARK: Pinned Top & Bottom Chrome (Fixed Step Pill + Floating Bottom Bar)

    private static let chromeVeil = Color(red: 10 / 255, green: 13 / 255, blue: 14 / 255)

    /// Intro top bar: matches `WelcomeIntroView`'s horizontal padding so
    /// loading skeleton and loaded intro share the exact same grid.
    private func introTopChrome(_ welcome: Welcome) -> some View {
        HStack {
            Spacer(minLength: 0)
            laterGlassPill(
                label: pose == .closed ? "Later" : welcome.actions.later,
                accessibilityLabel: welcome.actions.later
            )
        }
        .padding(.leading, introHorizontalInset)
        .padding(.trailing, topTrailingInset)
        .frame(height: SheetClose.diameter)
        .padding(.top, topControlTop)
        .ignoresSafeArea(.container, edges: .top)
        .frame(maxWidth: .infinity, alignment: .top)
    }

    /// Fixed top chrome over a soft edge fade: centres `WelcomeStepIndicator`
    /// on the exact same 44 pt vertical axis as Back and `Later` / `Set up
    /// later`, aligning leading/trailing controls to the same grid as posters,
    /// cards, and the floating bottom bar on every pose.
    private func topChrome(welcome: Welcome, index: Int, total: Int, label: String) -> some View {
        ZStack(alignment: .top) {
            LinearGradient(
                stops: [
                    .init(color: Self.chromeVeil.opacity(0.92), location: 0),
                    .init(color: Self.chromeVeil.opacity(0.56), location: 0.52),
                    .init(color: .clear, location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .frame(height: pose == .closed ? 88 : 80)
            .ignoresSafeArea(.container, edges: [.top, .horizontal])
            .allowsHitTesting(false)

            ZStack {
                WelcomeStepIndicator(
                    index: index,
                    total: total,
                    label: label
                )
                .allowsHitTesting(false)

                HStack(spacing: Spacing.s8) {
                    if session.flow.canGoBack {
                        Button {
                            goBack()
                        } label: {
                            Image(systemName: "chevron.left")
                                .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                                .foregroundStyle(.primary)
                        }
                        .buttonStyle(.glassCircle(SheetClose.diameter))
                        .accessibilityLabel(Text(verbatim: welcome.actions.back))
                    }

                    Spacer(minLength: 0)

                    if !session.flow.isLast {
                        laterGlassPill(
                            label: pose == .closed ? "Later" : welcome.actions.later,
                            accessibilityLabel: welcome.actions.later
                        )
                    }
                }
                .padding(.leading, horizontalInset)
                .padding(.trailing, topTrailingInset)
            }
            .frame(height: SheetClose.diameter)
            .padding(.top, topControlTop)
            .ignoresSafeArea(.container, edges: .top)
        }
        .frame(maxWidth: .infinity, alignment: .top)
    }

    private var hasGridSearch: Bool {
        session.flow.part == .watching || session.flow.part == .watched
    }

    private func bottomActionBar(_ welcome: Welcome) -> some View {
        let isUsername = session.flow.part == .username
        let isHistory = session.flow.part == .history
        let label = isHistory ? "Done for now" : session.flow.primaryLabel(picked: currentPickedCount, actions: welcome.actions)
        let disabled = isUsername && usernameAction.disabled
        let withSearch = hasGridSearch
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)

        return GlassEffectContainer(spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                if withSearch {
                    bottomSearchPill(prompt: welcome.grid.search, height: barHeight)
                        .transition(
                            reduceMotion
                                ? .opacity
                                : .opacity.combined(with: .move(edge: .leading))
                        )
                } else if isHistory {
                    Button {
                        dismissing = true
                        Task {
                            let ok = await model.dismissWelcome()
                            dismissing = false
                            if ok {
                                onClose()
                            } else {
                                toast.show(String(localized: .saveFailed), isError: true)
                            }
                        }
                    } label: {
                        HStack(spacing: Spacing.s6) {
                            GlyphIcon(glyph: .check16, size: 14)
                                .foregroundStyle(.white.opacity(0.65))
                            Text(verbatim: "Skip & finish")
                                .kitFont(.bodySm, weight: .medium)
                                .foregroundStyle(.white.opacity(0.66))
                        }
                        .padding(.horizontal, Spacing.s6)
                        .frame(minHeight: 44, alignment: .leading)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .disabled(dismissing)
                    .transition(.opacity)
                    Spacer(minLength: 0)
                } else {
                    Spacer(minLength: 0)
                }

                if withSearch && gridSearchFocused {
                    Button {
                        gridQuery = ""
                        gridSearchFocused = false
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                            .foregroundStyle(.primary)
                    }
                    .buttonStyle(.glassCircle(barHeight))
                    .accessibilityLabel(Text(.cancel))
                    .transition(reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.9)))
                } else {
                    Button {
                        if isUsername {
                            usernameAction.triggerSubmit()
                        } else {
                            advanceOrClose()
                        }
                    } label: {
                        Text(verbatim: label)
                            .monospacedDigit()
                            .contentTransition(.numericText())
                            .frame(minWidth: withSearch ? 124 : 136)
                    }
                    .buttonStyle(.primaryCapsule(.lg, fullWidth: false))
                    .disabled(disabled)
                    .shadow(color: .black.opacity(0.55), radius: 14, y: 8)
                    .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: label)
                    .transition(reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.94)))
                }
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: gridSearchFocused)
        .animation(stepAnimation, value: withSearch)
        .padding(.horizontal, horizontalInset)
        .frame(maxWidth: .infinity)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s12)
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { toast.pinnedBarTop = $0 }
        .onDisappear { toast.pinnedBarTop = nil }
    }

    /// Floating Liquid Glass search pill beside the step's white capsule on Steps 2 & 3.
    private func bottomSearchPill(prompt: String, height barHeight: CGFloat) -> some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .search16, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
            TextField(
                "",
                text: $gridQuery,
                prompt: Text(verbatim: prompt).foregroundStyle(.white.opacity(0.55))
            )
            .kitFont(.bodySm)
            .foregroundStyle(.white)
            .tint(.white)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .submitLabel(.search)
            .onSubmit { gridSearchFocused = false }
            .focused($gridSearchFocused)
            if !gridQuery.isEmpty {
                Button {
                    gridQuery = ""
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 17))
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: barHeight, height: barHeight)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.leading, Spacing.s16)
        .padding(.trailing, gridQuery.isEmpty ? Spacing.s16 : Spacing.s2)
        .frame(height: barHeight)
        .frame(maxWidth: .infinity)
        .background(.ultraThinMaterial, in: .capsule)
        .background(Color(red: 28 / 255, green: 34 / 255, blue: 35 / 255).opacity(0.55), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(gridSearchFocused ? 0.35 : 0.14), lineWidth: 1)
        }
        .shadow(color: .black.opacity(0.55), radius: 14, y: 8)
    }

    private var currentPickedCount: Int {
        switch session.flow.part {
        case .services:
            settingsData.services?.selected.count ?? 0
        case .watching:
            session.count(.watching)
        case .watched:
            session.count(.watched)
        case .username, .history, .unknown, nil:
            0
        }
    }

    /// Prototype `320ms var(--ease-sheet)` (`cubic-bezier(0.32, 0.72, 0, 1)`).
    private var stepAnimation: Animation? {
        reduceMotion ? nil : .timingCurve(0.32, 0.72, 0, 1, duration: 0.32)
    }

    /// Directional horizontal step transition matching web `PageSlide`; reads
    /// the live `stepDirection` box so reversing Forward ↔ Back slides the
    /// exiting view out in the new direction rather than colliding.
    private var stepTransition: AnyTransition {
        if reduceMotion {
            return .opacity
        }
        return AnyTransition(WelcomeStepSlideTransition(direction: stepDirection, distance: 28))
    }

    /// Deliberate horizontal swipe across the stage: swipe right to go Back,
    /// swipe left to return forward across steps already visited or completed.
    /// Yields to horizontal poster rail scrolling via `railScrollGuard` (zero
    /// `GeometryReader` / per-frame preference overhead) and while search is focused.
    private var stepSwipe: some Gesture {
        DragGesture(minimumDistance: 24, coordinateSpace: .global)
            .onEnded { value in
                guard !gridSearchFocused, !railScrollGuard.shouldBlockSwipe else { return }
                let dx = value.translation.width
                let dy = value.translation.height
                let predicted = value.predictedEndTranslation.width
                guard abs(dx) > abs(dy) * 1.5,
                      abs(dx) >= 56 || abs(predicted) >= 96 else { return }
                if dx > 0, session.flow.canGoBack {
                    swipeHaptic &+= 1
                    goBack()
                } else if dx < 0, session.flow.canSwipeForward {
                    if session.flow.part == .username {
                        guard !usernameAction.disabled else { return }
                        swipeHaptic &+= 1
                        usernameAction.triggerSubmit()
                    } else {
                        swipeHaptic &+= 1
                        advanceOrClose()
                    }
                }
            }
    }

    /// Floating Liquid Glass pill beneath top chrome while the device is offline.
    private var offlineBanner: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .history13, size: 14)
                .foregroundStyle(.white.opacity(0.75))
                .accessibilityHidden(true)
            Text("You’re offline. Reconnect to save your picks.")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.9))
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s8)
        .background(.ultraThinMaterial, in: .capsule)
        .background(Self.chromeVeil.opacity(0.78), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(0.14), lineWidth: 1)
        }
        .padding(.horizontal, horizontalInset)
    }

    private static func networkOfflineStream() -> AsyncStream<Bool> {
        AsyncStream { continuation in
            let monitor = NWPathMonitor()
            monitor.pathUpdateHandler = { path in
                continuation.yield(path.status != .satisfied)
            }
            let queue = DispatchQueue(label: "es.tvseri.welcome.network")
            monitor.start(queue: queue)
            continuation.onTermination = { _ in
                monitor.cancel()
            }
        }
    }

    private var skeletonStepIndex: Int? {
        switch startPart {
        case .services: 0
        case .watching: 1
        case .watched: 2
        case .username: 3
        case .history: 4
        case .unknown, nil: nil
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

    private func runAnswer(
        _ answer: WelcomeAnswer,
        for tile: WelcomeTile,
        in part: SetupPart,
        page: SeriesPage
    ) async {
        guard let result = await session.answer(answer, page: page, in: part, model: model) else {
            return
        }
        switch result.outcome {
        case .saved, .savedUnread:
            if let message = result.toast {
                if result.undo.isEmpty {
                    toast.show(message)
                } else {
                    let currentModel = model
                    let currentToast = toast
                    toast.show(
                        message,
                        undoLabel: String(localized: .undo),
                        undo: {
                            guard let undoResult = await session.undo(result, page: page, in: part, model: currentModel) else {
                                return
                            }
                            switch undoResult.outcome {
                            case .signedOut:
                                currentToast.showSignIn()
                            case .failed:
                                currentToast.show(undoResult.failureMessage ?? String(localized: .saveFailed), isError: true)
                            case .saved, .savedUnread, .refused:
                                break
                            }
                        }
                    )
                }
            }
        case .signedOut:
            toast.showSignIn()
        case .failed:
            toast.show(String(localized: .saveFailed), isError: true)
        case .refused:
            break
        }
    }
}

@MainActor
private final class WelcomeStepDirection {
    var sign: CGFloat = 1
}

private struct WelcomeStepSlideTransition: Transition {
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
