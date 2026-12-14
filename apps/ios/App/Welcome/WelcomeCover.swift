import Core
import SwiftUI

/// Full-screen Welcome cover (Final · D · Stage): Spotlight opening over
/// today's top series, then the server's five steps one at a time, each saving
/// as it goes. Uses a clean floating glass top bar (leading Back circle,
/// centred step indicator, trailing Later pill) and a floating bottom primary
/// capsule over `.soft` scroll edges in every Duo pose (`closed`, `tall`, `wide`).
struct WelcomeCover: View {
    let startPart: SetupPart?
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSize) private var windowSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var session: WelcomeSession
    @State private var settingsData = SettingsData()
    @State private var servicesEditor = ServicesEditor()
    @State private var toast = ToastCenter()
    @State private var usernameAction = WelcomeUsernameAction()
    @State private var focusArt: (backdrop: String, color: String?)?

    init(startPart: SetupPart?, onClose: @escaping () -> Void) {
        self.startPart = startPart
        self.onClose = onClose
        _session = State(initialValue: WelcomeSession(at: startPart))
    }

    private var activeBackdrop: String {
        if session.flow.isOpening {
            return session.top?.backdrop ?? ""
        }
        return focusArt?.backdrop ?? session.top?.backdrop ?? ""
    }

    private var activeColorHex: String {
        if session.flow.isOpening {
            return session.top?.backdropColor ?? ""
        }
        return focusArt?.color ?? session.top?.backdropColor ?? ""
    }

    private var pageInk: Color {
        activeColorHex.isEmpty ? Color(.ground) : Color(ink: activeColorHex)
    }

    var body: some View {
        ZStack {
            // Full-screen page colour matching Home's `SpotlightGroundFill` and
            // `SeriesBody` (`Color(ink:)`), so `HeroShade` and the ambient glow
            // dissolve into it with zero horizontal seam.
            pageInk
                .ignoresSafeArea()
                .animation(reduceMotion ? nil : .easeOut(duration: 0.45), value: activeColorHex)

            if session.flow.isOpening {
                if !activeBackdrop.isEmpty {
                    VStack(spacing: 0) {
                        HeroShade(
                            kind: .spotlight,
                            backdrop: activeBackdrop,
                            color: activeColorHex,
                            includeReachInFrame: true,
                            height: pose.spotlightHeight(screen: windowSize.height)
                        )
                        Spacer(minLength: 0)
                    }
                    .ignoresSafeArea()
                    .allowsHitTesting(false)
                }
            } else {
                WelcomeGround(
                    backdrop: activeBackdrop,
                    color: activeColorHex
                )
            }
            content
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            if let welcome = session.welcome {
                topBar(welcome)
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if !session.flow.isOpening, let welcome = session.welcome {
                bottomActionBar(welcome)
            }
        }
        .overlay {
            ToastOverlay(center: toast)
        }
        .environment(\.toastCenter, toast)
        .preferredColorScheme(.dark)
        .task {
            async let opened: Void = model.welcomeOpened()
            async let loaded: Void = session.load(model: model)
            async let services: Void = settingsData.loadServices(model)
            _ = await (opened, loaded, services)
        }
    }

    // MARK: Top Bar

    private func topBar(_ welcome: Welcome) -> some View {
        ZStack {
            if !session.flow.isOpening, let index = session.flow.index {
                WelcomeStepIndicator(
                    index: index,
                    total: session.flow.steps.count,
                    label: session.flow.stepLabel ?? ""
                )
            }

            HStack {
                if session.flow.canGoBack {
                    Button {
                        withAnimation(stepAnimation) {
                            session.flow.back()
                        }
                    } label: {
                        GlyphIcon(glyph: .chevronLeft16, size: 16)
                            .foregroundStyle(.white)
                    }
                    .buttonStyle(.glassCircle(SheetClose.diameter))
                    .accessibilityLabel(Text(verbatim: welcome.actions.back))
                } else {
                    Color.clear
                        .frame(width: SheetClose.diameter, height: SheetClose.diameter)
                }

                Spacer(minLength: Spacing.s12)

                if !session.flow.isLast {
                    Button(laterLabel(welcome)) {
                        onClose()
                    }
                    .buttonStyle(.glassCapsule(.sm))
                } else {
                    Color.clear
                        .frame(width: SheetClose.diameter, height: SheetClose.diameter)
                }
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s8)
    }

    // MARK: Content

    @ViewBuilder
    private var content: some View {
        if let welcome = session.welcome {
            stepBody(welcome)
                .id(session.flow.index ?? -1)
                .transition(reduceMotion ? .opacity : .opacity.combined(with: .offset(y: 8)))
                .animation(stepAnimation, value: session.flow.index)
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

    @ViewBuilder
    private func stepBody(_ welcome: Welcome) -> some View {
        if session.flow.isOpening {
            WelcomeIntroView(
                welcome: welcome,
                top: session.top,
                onStart: {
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
                    onFocusArt: { backdrop, color in
                        focusArt = (backdrop, color)
                    }
                )
            case .watched:
                WelcomeGridStep(
                    part: .watched,
                    welcome: welcome,
                    session: session,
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

    // MARK: Bottom Primary Capsule

    private func bottomActionBar(_ welcome: Welcome) -> some View {
        let isUsername = session.flow.part == .username
        let label = session.flow.primaryLabel(picked: currentPickedCount, actions: welcome.actions)
        let disabled = isUsername && usernameAction.disabled
        let busy = isUsername && usernameAction.saving

        return HStack {
            Button {
                if isUsername {
                    usernameAction.triggerSubmit()
                } else {
                    advanceOrClose()
                }
            } label: {
                HStack(spacing: Spacing.s8) {
                    if busy {
                        ProgressView()
                            .tint(Color(.ink))
                            .controlSize(.small)
                    }
                    Text(verbatim: label)
                        .monospacedDigit()
                    if !session.flow.isLast && !busy {
                        GlyphIcon(glyph: .arrowRight16, size: 15)
                            .accessibilityHidden(true)
                    }
                }
            }
            .buttonStyle(.primaryCapsule(.lg, fullWidth: true))
            .disabled(disabled || busy)
            .frame(maxWidth: pose == .closed ? .infinity : 320)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, Spacing.page)
        .padding(.top, Spacing.s12)
        .padding(.bottom, Spacing.s12)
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

    private func laterLabel(_ welcome: Welcome) -> String {
        pose == .closed ? "Later" : welcome.actions.later
    }

    private var stepAnimation: Animation? {
        reduceMotion ? nil : .snappy(duration: 0.28)
    }

    private func advanceOrClose() {
        withAnimation(stepAnimation) {
            if !session.flow.advance() {
                onClose()
            }
        }
    }
}

/// Blurred ambient backdrop dissolving seamlessly into `Color(ink:)` (matching
/// `HeroShade` on Home and Series).
private struct WelcomeGround: View {
    let backdrop: String
    let color: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GeometryReader { proxy in
            let height = min(proxy.size.height, 640)
            let ink = color.isEmpty ? Color(.ground) : Color(ink: color)
            ZStack(alignment: .top) {
                if !backdrop.isEmpty {
                    Picture(HeroShade.ambientSource(backdrop), .ambient)
                        .id(backdrop)
                        .modifier(AmbientPlacement(box: height))
                        .frame(width: proxy.size.width, height: height)
                        .clipped()
                        .opacity(0.65)
                        .transition(.opacity)
                }
                LinearGradient(
                    stops: [
                        .init(color: ink.opacity(0.28), location: 0),
                        .init(color: ink.opacity(0.74), location: 0.62),
                        .init(color: ink, location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: height)
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.5), value: backdrop)
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Five thin progress bars centred in the top bar.
struct WelcomeStepIndicator: View {
    let index: Int
    let total: Int
    let label: String

    var body: some View {
        HStack(spacing: Spacing.s4) {
            ForEach(0..<max(total, 1), id: \.self) { step in
                Capsule()
                    .fill(step <= index ? Color.white : Color.white.opacity(0.2))
                    .frame(width: 18, height: 3)
            }
        }
        .accessibilityElement()
        .accessibilityLabel(Text(verbatim: label))
    }
}

/// Centred step heading (display title + body line) shared by all five steps.
struct WelcomeStepHead: View {
    let title: String
    let bodyText: String

    var body: some View {
        VStack(spacing: Spacing.s8) {
            Text(verbatim: title)
                .kitFont(.title1)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            Text(verbatim: bodyText)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.78))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 520)
        }
        .frame(maxWidth: .infinity)
    }
}
