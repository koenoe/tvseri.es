import Core
import SwiftUI

/// Full-screen Welcome cover (Final · D · Stage): full-bleed opening styled
/// like `SignedOutScreen`, then the server's five steps one at a time, each
/// saving as it goes. Uses a native `NavigationStack` toolbar so iPhone Duo
/// renders Later / Close in its native vertical Liquid Glass action rail
/// (closed & open wide) and top-trailing on held tall / standard iPhone.
struct WelcomeCover: View {
    let startPart: SetupPart?
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine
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

    var body: some View {
        Group {
            if pose == .closed {
                closedShell
            } else {
                NavigationStack {
                    stageContent
                        .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
                        .toolbarTitleDisplayMode(.inline)
                        .toolbar(removing: .title)
                        .toolbarMinimizationBehavior(.never, for: .navigationBar)
                        .toolbar {
                            if let welcome = session.welcome {
                                coverToolbar(welcome)
                            }
                        }
                }
            }
        }
        .overlay(alignment: .topLeading) {
            if session.flow.isOpening {
                FloatingWordmark()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .ignoresSafeArea(.container, edges: .top)
                    .transition(.opacity)
            }
        }
        .overlay {
            ToastOverlay(
                center: toast,
                horizontalPadding: pose == .closed ? Spacing.s24 : nil
            )
            .ignoresSafeArea(.container, edges: pose == .closed ? .horizontal : [])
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
    }

    /// Duo Closed has no tab bar inside Welcome's full-screen cover: ignore the
    /// horizontal safe area reserved for the vertical tab rail so cards, grids
    /// and the floating bottom bar use the full 466 pt display width, while
    /// keeping Back / Close and the step pill clear of the top-right camera and
    /// vertical status bar.
    private var closedShell: some View {
        stageContent
            .overlay(alignment: .topTrailing) {
                if session.flow.isOpening, let welcome = session.welcome {
                    laterGlassPill(label: "Later", accessibilityLabel: welcome.actions.later)
                        .padding(.top, closedTopControlTop)
                        .padding(.trailing, closedCameraClearance)
                        .ignoresSafeArea(.container, edges: .top)
                        .transition(.opacity)
                }
            }
            .ignoresSafeArea(.container, edges: .horizontal)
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
                if !session.flow.isOpening, let index = session.flow.index {
                    topChrome(
                        index: index,
                        total: session.flow.steps.count,
                        label: session.flow.stepLabel ?? ""
                    )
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
                .frame(height: pose == .closed ? closedTopControlTop + SheetClose.diameter + 4 : 44)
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

    /// Top inset aligning 44 pt glass controls with Duo Closed's camera line
    /// (or below the status bar on standard upright iPhones).
    private var closedTopControlTop: CGFloat {
        if windowSafeTop > 0 {
            return windowSafeTop + Spacing.s6
        }
        return max(Spacing.s16, (windowCameraLine ?? FloatingWordmark.closedCameraLine) - SheetClose.diameter / 2)
    }

    /// Clears the outer camera capsule on Duo Closed (starts ~75 pt from the
    /// physical right edge, so 84 pt tucks `Later` 9 pt left of it without
    /// double-counting safe area); standard 20 pt on upright iPhones.
    private var closedCameraClearance: CGFloat {
        windowSafeTop > 0 ? Spacing.s20 : 84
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

            if startPart == nil || session.flow.isOpening {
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

    // MARK: Native Toolbar (Duo Vertical Action Rail + Top Bar)

    @ToolbarContentBuilder
    private func coverToolbar(_ welcome: Welcome) -> some ToolbarContent {
        if session.flow.canGoBack {
            ToolbarItem(placement: .topBarLeading) {
                Button {
                    goBack()
                } label: {
                    Label(welcome.actions.back, systemImage: "chevron.left")
                }
            }
        }

        if !session.flow.isLast {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    onClose()
                } label: {
                    Text(verbatim: welcome.actions.later)
                        .kitFont(.bodySm, weight: .medium)
                }
            }
            .visibilityPriority(.high)
        }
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
                ProgressView()
                    .tint(.white)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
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

    /// Fixed top step indicator over a soft edge fade (prototype `.edgeblur` +
    /// `.stepind.dots`). On Duo Closed (full width without the vertical rail),
    /// carries the 44 pt glass Back and Close circles at top-leading, aligned
    /// with the camera line and clear of the top-right status bar.
    private func topChrome(index: Int, total: Int, label: String) -> some View {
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
            .frame(height: pose == .closed ? 88 : 68)
            .ignoresSafeArea(.container, edges: [.top, .horizontal])
            .allowsHitTesting(false)

            if pose == .closed {
                ZStack {
                    WelcomeStepIndicator(
                        index: index,
                        total: total,
                        label: label
                    )
                    .allowsHitTesting(false)

                    HStack(spacing: Spacing.s8) {
                        if session.flow.canGoBack, let welcome = session.welcome {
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

                        if !session.flow.isLast, let welcome = session.welcome {
                            laterGlassPill(label: "Later", accessibilityLabel: welcome.actions.later)
                        }
                    }
                    .padding(.leading, Spacing.s20)
                    .padding(.trailing, closedCameraClearance)
                }
                .frame(height: SheetClose.diameter)
                .padding(.top, closedTopControlTop)
                .ignoresSafeArea(.container, edges: .top)
            } else {
                WelcomeStepIndicator(
                    index: index,
                    total: total,
                    label: label
                )
                .padding(.top, FloatingWordmark.top(pose: pose, windowSafeTop: windowSafeTop, height: 24, cameraLine: windowCameraLine))
                .ignoresSafeArea(.container, edges: .top)
                .allowsHitTesting(false)
            }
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

        return HStack(spacing: Spacing.s8) {
            if withSearch {
                bottomSearchPill(prompt: welcome.grid.search)
                    .transition(
                        reduceMotion
                            ? .opacity
                            : .opacity.combined(with: .move(edge: .leading))
                    )
            } else {
                Spacer(minLength: 0)
            }

            if withSearch && gridSearchFocused {
                CloseCircleButton(accessibilityLabel: .cancel) {
                    gridQuery = ""
                    gridSearchFocused = false
                }
                .transition(.opacity.combined(with: .scale(scale: 0.9)))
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
                .transition(.opacity.combined(with: .scale(scale: 0.94)))
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: gridSearchFocused)
        .animation(stepAnimation, value: withSearch)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, pose == .closed ? Spacing.s24 : Spacing.page)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s12)
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { toast.pinnedBarTop = $0 }
        .onDisappear { toast.pinnedBarTop = nil }
    }

    /// Floating glass search pill beside the step's white capsule on Steps 2 & 3
    /// (prototype `.iosbar > .ios-search`). Expands full width when focused.
    private func bottomSearchPill(prompt: String) -> some View {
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
            .focused($gridSearchFocused)
            if !gridQuery.isEmpty {
                Button {
                    gridQuery = ""
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 17))
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: 44, height: 44)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.leading, Spacing.s16)
        .padding(.trailing, gridQuery.isEmpty ? Spacing.s16 : Spacing.s2)
        .frame(height: 48)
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

/// Full-bleed opening backdrop using `SignedOutScreen`'s exact scrim recipe:
/// full-screen backdrop image with a subtle top scrim, wide leading scrim, and
/// smooth bottom foot scrim melting into `ground` with zero seams.
private struct WelcomeIntroBackdrop: View {
    let backdrop: String
    let ground: Color

    @Environment(\.pose) private var pose

    var body: some View {
        ZStack {
            ground
            if !backdrop.isEmpty {
                Picture(backdrop, .hero)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .clipped()
            }
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.5), location: 0),
                    .init(color: .black.opacity(0), location: 0.22),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            LinearGradient(
                stops: [
                    .init(color: ground.opacity(0.95), location: 0),
                    .init(color: ground.opacity(0.86), location: 0.32),
                    .init(color: ground.opacity(0), location: 0.64),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )
            .opacity(pose == .wide ? 1 : 0)
            LinearGradient(
                stops: footScrim,
                startPoint: .bottom,
                endPoint: .top
            )
        }
    }

    private var footScrim: [Gradient.Stop] {
        pose == .wide
            ? [.init(color: ground.opacity(0.92), location: 0), .init(color: ground.opacity(0), location: 0.44)]
            : [.init(color: ground, location: 0), .init(color: ground.opacity(0.92), location: 0.38), .init(color: ground.opacity(0), location: 0.74)]
    }
}

/// Full-screen blurred atmosphere for steps 1–5 matching the prototype's
/// `.atmo` + `.atmo-fade`: pre-blurred `DecodeSlot.ambient` art scaled to fill
/// the entire viewport under a light vertical dark veil so colour breathes top
/// to bottom without double-dimming into flat black, crossfading smoothly when
/// the focused series changes.
private struct WelcomeGround: View {
    let backdrop: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private static let veilInk = Color(red: 10 / 255, green: 13 / 255, blue: 14 / 255)

    var body: some View {
        GeometryReader { proxy in
            ZStack {
                Self.veilInk
                if !backdrop.isEmpty {
                    // Prototype `.atmo`: `brightness(.5)` dims bright backdrops
                    // (like yellow Bad Monkey) into a rich cinema glow before
                    // the vertical `.atmo-fade` gradient.
                    Picture(HeroShade.ambientSource(backdrop), .ambient)
                        .id(backdrop)
                        .frame(width: proxy.size.width, height: proxy.size.height)
                        .scaleEffect(1.18)
                        .clipped()
                        .opacity(0.5)
                        .transition(.opacity)
                }
                LinearGradient(
                    stops: [
                        .init(color: Self.veilInk.opacity(0.22), location: 0),
                        .init(color: Self.veilInk.opacity(0.58), location: 0.65),
                        .init(color: Self.veilInk.opacity(0.84), location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.6), value: backdrop)
        }
    }
}

/// Glass pill step indicator matching prototype `.stepind.dots`: `16 × 6` white
/// pill for the active step, `6 × 6` dots for completed (`white/60`) and open
/// (`white/20`), inside a `24 pt` subtle glass capsule.
struct WelcomeStepIndicator: View {
    let index: Int
    let total: Int
    let label: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.s6) {
            ForEach(0..<max(total, 1), id: \.self) { step in
                let isCurrent = step == index
                let isDone = step < index
                Capsule()
                    .fill(
                        isCurrent
                            ? Color.white
                            : Color.white.opacity(isDone ? 0.6 : 0.2)
                    )
                    .frame(width: isCurrent ? 16 : 6, height: 6)
            }
        }
        .animation(
            reduceMotion ? nil : .timingCurve(0.32, 0.72, 0, 1, duration: 0.32),
            value: index
        )
        .padding(.horizontal, 10)
        .frame(height: 24)
        .background(.ultraThinMaterial, in: .capsule)
        .background(.white.opacity(0.05), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .accessibilityElement()
        .accessibilityLabel(Text(verbatim: label))
    }
}

/// Centred step heading (display title + body line) shared by all five steps.
struct WelcomeStepHead: View {
    let title: String
    let bodyText: String

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(spacing: Spacing.s8) {
            Text(verbatim: title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
                .minimumScaleFactor(0.8)
                .frame(maxWidth: pose == .closed ? 320 : .infinity)
                .accessibilityAddTraits(.isHeader)
            Text(verbatim: bodyText)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.78))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: pose == .closed ? 320 : 520)
        }
        .frame(maxWidth: .infinity)
    }
}
