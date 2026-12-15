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
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var session: WelcomeSession
    @State private var settingsData = SettingsData()
    @State private var servicesEditor = ServicesEditor()
    @State private var toast = ToastCenter()
    @State private var usernameAction = WelcomeUsernameAction()
    @State private var focusArt: (backdrop: String, color: String?)?
    @State private var stepDirection = 1
    @State private var hasNavigated = false
    @State private var swipeHaptic = 0
    @State private var railFrame: CGRect = .null
    @State private var gridQuery = ""
    @State private var isOffline = false
    @FocusState private var gridSearchFocused: Bool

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
        WelcomeLayout.horizontalInset(for: pose)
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
            .overlay {
                ToastOverlay(
                    center: toast,
                    horizontalPadding: horizontalInset,
                    centeredOnWide: true
                )
                .ignoresSafeArea(.container, edges: pose == .tall ? [] : .horizontal)
            }
            .environment(\.toastCenter, toast)
            .environment(\.pageGroundSource, PageGroundSource(pageInk))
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
            .onPreferenceChange(WelcomeProfileRailFrameKey.self) { railFrame = $0 }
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
                    bottomChrome(welcome)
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
                    Button("Close") { onClose() }
                        .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                }
                .padding(Spacing.page)
            } else {
                loadingSkeleton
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
                    stepDirection = 1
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
                    onFocusArt: { backdrop, color in
                        focusArt = (backdrop, color)
                    }
                )
            case .watched:
                WelcomeGridStep(
                    part: .watched,
                    welcome: welcome,
                    session: session,
                    query: gridQuery,
                    onFocusArt: { backdrop, color in
                        focusArt = (backdrop, color)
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

    /// Intro top bar: places `Later` / `Set up later` on the exact same
    /// trailing margin and vertical line as steps 1–4.
    private func introTopChrome(_ welcome: Welcome) -> some View {
        HStack {
            Spacer(minLength: 0)
            laterGlassPill(
                label: pose == .closed ? "Later" : welcome.actions.later,
                accessibilityLabel: welcome.actions.later
            )
        }
        .padding(.leading, horizontalInset)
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

    /// Floating bottom bar (prototype `.iosbar`), laid out inside `stageContent`
    /// over `scrollEdgeMask` so scrolled content dissolves cleanly into the
    /// blurred ground instead of peeking beneath the pills.
    private func bottomChrome(_ welcome: Welcome) -> some View {
        bottomActionBar(welcome)
    }

    private var hasGridSearch: Bool {
        session.flow.part == .watching || session.flow.part == .watched
    }

    private func bottomActionBar(_ welcome: Welcome) -> some View {
        let isUsername = session.flow.part == .username
        let label = session.flow.primaryLabel(picked: currentPickedCount, actions: welcome.actions)
        let disabled = isUsername && usernameAction.disabled
        let withSearch = hasGridSearch
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)

        return HStack(spacing: Spacing.s8) {
            if withSearch {
                bottomSearchPill(prompt: welcome.grid.search, height: barHeight)
                    .transition(
                        reduceMotion
                            ? .opacity
                            : .opacity.combined(with: .move(edge: .leading))
                    )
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
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: gridSearchFocused)
        .animation(stepAnimation, value: withSearch)
        .padding(.horizontal, horizontalInset)
        .frame(maxWidth: .infinity)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s12)
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { toast.pinnedBarTop = $0 }
        .onDisappear { toast.pinnedBarTop = nil }
    }

    /// Floating glass search pill beside the step's white capsule on Steps 2 & 3
    /// (prototype `.iosbar > .ios-search`). Expands full width when focused.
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

    /// Directional horizontal step transition matching prototype `.fx-step` /
    /// `.fx-step-back` and web `PageSlide`; falls back to pure fade with
    /// Reduce Motion.
    private var stepTransition: AnyTransition {
        if reduceMotion {
            return .opacity
        }
        let dx: CGFloat = stepDirection >= 0 ? 28 : -28
        return .asymmetric(
            insertion: .opacity.combined(with: .offset(x: dx)),
            removal: .opacity.combined(with: .offset(x: -dx * 0.65))
        )
    }

    /// Deliberate horizontal swipe across the stage: swipe right to go Back,
    /// swipe left to return forward across steps already visited or completed.
    /// Ignores drags starting inside the horizontal poster rail or while search
    /// is focused so vertical/rail scrolling never triggers a step change.
    private var stepSwipe: some Gesture {
        DragGesture(minimumDistance: 24, coordinateSpace: .global)
            .onEnded { value in
                guard !gridSearchFocused else { return }
                if !railFrame.isNull, railFrame.contains(value.startLocation) { return }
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

    /// Prototype `r2Banner` (`err-offline`): floating pill beneath top chrome
    /// while the device is offline during steps 1–5.
    private var offlineBanner: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .history13, size: 14)
                .foregroundStyle(.white.opacity(0.75))
                .accessibilityHidden(true)
            Text(verbatim: "You’re offline. Keep going: your picks stay here and save when you’re back.")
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

    /// Step-aware skeleton while `GET /api/app/welcome` loads so both post-login
    /// opens (Intro) and deep-links from Finish setting up paint the exact
    /// step's layout immediately instead of a generic spinner.
    @ViewBuilder
    private var loadingSkeleton: some View {
        switch startPart {
        case nil, .unknown:
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Spacer(minLength: 0)
                Ghost(shape: Capsule())
                    .frame(width: 196, height: 24)
                GhostLine(.display, width: .points(220))
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    GhostLine(.bodySm, width: .fraction(0.92))
                    GhostLine(.bodySm, width: .fraction(0.68))
                }
                .frame(maxWidth: 420, alignment: .leading)
                Ghost(shape: Capsule())
                    .frame(width: pose == .closed ? nil : 156, height: CapsuleSize.lg.scaledHeight(at: typeSize))
                    .frame(maxWidth: pose == .closed ? .infinity : 156)
                    .padding(.top, Spacing.s8)
            }
            .padding(.horizontal, horizontalInset)
            .padding(.bottom, pose == .closed ? 36 : pose == .tall ? Spacing.s40 : Spacing.s48)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
            .ghostPulse()
            .accessibilityHidden(true)

        case .services:
            let cols = pose == .wide ? 6 : pose == .tall ? 4 : 3
            let gridColumns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s12), count: cols)
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                Spacer(minLength: 0)
                skeletonHead(withPill: true, bodyLines: 1)
                VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        HStack {
                            GhostLine(.body, width: .points(160))
                            Spacer()
                            GhostLine(.meta, width: .points(64))
                        }
                        GhostLine(.meta, width: .points(210))
                        Ghost(shape: Capsule())
                            .frame(height: 44)
                            .padding(.top, Spacing.s4)
                    }
                    LazyVGrid(columns: gridColumns, spacing: Spacing.s12) {
                        ForEach(0..<(cols * 2), id: \.self) { _ in
                            VStack(spacing: Spacing.s8) {
                                Ghost(shape: RoundedRectangle(cornerRadius: 12))
                                    .frame(width: 56, height: 56)
                                GhostLine(.caption, width: .points(54))
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, Spacing.s16)
                            .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16))
                        }
                    }
                    GhostLine(.bodySm, width: .points(92))
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.top, Spacing.s4)
                }
                .padding(WelcomeLayout.cardPadding(for: pose))
                .settingsCard()
                Spacer(minLength: 0)
            }
            .padding(.horizontal, horizontalInset)
            .padding(.top, WelcomeLayout.stepTopPadding(for: pose))
            .padding(.bottom, 96)
            .overlay(alignment: .bottom) { skeletonBottomBar(withSearch: false) }
            .ghostPulse()
            .accessibilityHidden(true)

        case .watching, .watched:
            let colCount = pose == .wide ? 5 : pose == .tall ? 4 : 3
            let cols = Array(repeating: GridItem(.flexible(), spacing: pose.gutter, alignment: .top), count: colCount)
            ScrollView {
                VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                    skeletonHead(withPill: false, bodyLines: startPart == .watched ? 2 : 1)
                    if startPart == .watched {
                        Ghost(shape: Capsule())
                            .frame(width: 248, height: 36)
                            .frame(maxWidth: .infinity, alignment: pose == .closed ? .center : .leading)
                    }
                    LazyVGrid(columns: cols, spacing: max(pose.gutter, Spacing.s20)) {
                        ForEach(0..<12, id: \.self) { _ in
                            VStack(alignment: .leading, spacing: Spacing.s6) {
                                Ghost(shape: RoundedRectangle(cornerRadius: 10))
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                GhostLine(.caption, width: .fraction(0.75))
                                if startPart == .watching {
                                    GhostLine(.meta, width: .fraction(0.5))
                                }
                            }
                        }
                    }
                }
                .padding(.horizontal, horizontalInset)
                .padding(.top, WelcomeLayout.stepTopPadding(for: pose))
                .padding(.bottom, 108)
            }
            .scrollIndicators(.hidden)
            .overlay(alignment: .bottom) { skeletonBottomBar(withSearch: true) }
            .ghostPulse()
            .accessibilityHidden(true)

        case .username:
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                Spacer(minLength: 0)
                skeletonHead(withPill: false, bodyLines: 1)
                VStack(alignment: .leading, spacing: Spacing.s20) {
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        Ghost(shape: RoundedRectangle(cornerRadius: 12))
                            .frame(height: 48)
                        HStack(spacing: Spacing.s6) {
                            Ghost(shape: Circle()).frame(width: 13, height: 13)
                            GhostLine(.caption, width: .points(196))
                        }
                    }
                    HStack(spacing: Spacing.s12) {
                        Ghost(shape: Capsule()).frame(width: 112, height: 32)
                        GhostLine(.caption, width: .points(160))
                    }
                }
                .padding(WelcomeLayout.cardPadding(for: pose))
                .settingsCard()
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        GhostLine(.tileTitle, width: .points(116))
                        GhostLine(.meta, width: .points(164))
                    }
                    HStack(spacing: Spacing.s8) {
                        ForEach(0..<5, id: \.self) { _ in
                            Ghost(shape: RoundedRectangle(cornerRadius: 8))
                                .frame(width: 56, height: 84)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(WelcomeLayout.cardPadding(for: pose))
                .settingsCard()
                Spacer(minLength: 0)
            }
            .padding(.horizontal, horizontalInset)
            .padding(.top, WelcomeLayout.stepTopPadding(for: pose))
            .padding(.bottom, 96)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(alignment: .bottom) { skeletonBottomBar(withSearch: false) }
            .ghostPulse()
            .accessibilityHidden(true)

        case .history:
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                Spacer(minLength: 0)
                skeletonHead(withPill: false, bodyLines: 2)
                HStack(spacing: Spacing.s16) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 12))
                        .frame(width: 44, height: 44)
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        GhostLine(.body, width: .points(170))
                        GhostLine(.meta, width: .points(220))
                        GhostLine(.meta, width: .points(150))
                    }
                    Spacer(minLength: 0)
                    Ghost(shape: RoundedRectangle(cornerRadius: 4))
                        .frame(width: 16, height: 16)
                }
                .padding(WelcomeLayout.cardPadding(for: pose))
                .settingsCard()
                Spacer(minLength: 0)
            }
            .padding(.horizontal, horizontalInset)
            .padding(.top, WelcomeLayout.stepTopPadding(for: pose))
            .padding(.bottom, 108)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(alignment: .bottom) { skeletonBottomBar(withSearch: false) }
            .ghostPulse()
            .accessibilityHidden(true)
        }
    }

    private func skeletonHead(withPill: Bool, bodyLines: Int = 1) -> some View {
        VStack(spacing: Spacing.s12) {
            GhostLine(.display, width: .points(240))
            VStack(spacing: Spacing.s6) {
                GhostLine(.bodySm, width: .points(250))
                if bodyLines > 1 {
                    GhostLine(.bodySm, width: .points(180))
                }
            }
            if withPill {
                Ghost(shape: Capsule())
                    .frame(width: 196, height: 24)
                    .padding(.top, Spacing.s4)
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func skeletonBottomBar(withSearch: Bool) -> some View {
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)
        return HStack(spacing: Spacing.s8) {
            if withSearch {
                Ghost(shape: Capsule())
                    .frame(height: barHeight)
                    .frame(maxWidth: .infinity)
            } else {
                Spacer(minLength: 0)
            }
            Ghost(shape: Capsule())
                .frame(width: withSearch ? 124 : 136, height: barHeight)
        }
        .padding(.horizontal, horizontalInset)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s12)
    }

    private func goBack() {
        hasNavigated = true
        stepDirection = -1
        withAnimation(stepAnimation) {
            session.flow.back()
        }
    }

    private func advanceOrClose() {
        hasNavigated = true
        stepDirection = 1
        withAnimation(stepAnimation) {
            if !session.flow.advance() {
                onClose()
            }
        }
    }
}
