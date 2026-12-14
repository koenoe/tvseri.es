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
        NavigationStack {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background { coverBackground }
                .containerBackground(.clear, for: .navigation)
                .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .toolbarMinimizationBehavior(.never, for: .navigationBar)
                .toolbar {
                    if let welcome = session.welcome {
                        coverToolbar(welcome)
                    }
                }
                .safeAreaInset(edge: .bottom, spacing: 0) {
                    if !session.flow.isOpening, let welcome = session.welcome {
                        bottomActionBar(welcome)
                    }
                }
        }
        .overlay(alignment: .topLeading) {
            if session.flow.isOpening {
                FloatingWordmark()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .ignoresSafeArea(.container, edges: .top)
            }
        }
        .overlay {
            ToastOverlay(center: toast)
        }
        .environment(\.toastCenter, toast)
        .environment(\.pageGroundSource, PageGroundSource(pageInk))
        .preferredColorScheme(.dark)
        .task {
            async let opened: Void = model.welcomeOpened()
            async let loaded: Void = session.load(model: model)
            async let services: Void = settingsData.loadServices(model)
            _ = await (opened, loaded, services)
        }
    }

    // MARK: Full-bleed Background

    /// Lives in `.background` so artwork never inflates the content's measured
    /// height (which previously pushed the opening `Start` button off-screen).
    private var coverBackground: some View {
        ZStack {
            pageInk
                .animation(reduceMotion ? nil : .easeOut(duration: 0.45), value: activeColorHex)

            if session.flow.isOpening {
                WelcomeIntroBackdrop(
                    backdrop: activeBackdrop,
                    ground: pageInk
                )
                .transition(.opacity)
            } else {
                WelcomeGround(backdrop: activeBackdrop)
                    .transition(.opacity)
            }
        }
        .animation(reduceMotion ? nil : .easeOut(duration: 0.5), value: session.flow.isOpening)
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
                    withAnimation(stepAnimation) {
                        session.flow.back()
                    }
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
                    Label(welcome.actions.later, systemImage: "xmark")
                }
            }
            .visibilityPriority(.high)
        }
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
            .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { toast.pinnedBarTop = $0 }
            .onDisappear { toast.pinnedBarTop = nil }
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

/// Full-bleed opening backdrop using `SignedOutScreen`'s exact scrim recipe:
/// full-screen backdrop image with a subtle top scrim, wide leading scrim, and
/// smooth bottom foot scrim melting into `ground` with zero seams.
private struct WelcomeIntroBackdrop: View {
    let backdrop: String
    let ground: Color

    @Environment(\.pose) private var pose

    var body: some View {
        ZStack {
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
                if !backdrop.isEmpty {
                    Picture(HeroShade.ambientSource(backdrop), .ambient)
                        .id(backdrop)
                        .frame(width: proxy.size.width, height: proxy.size.height)
                        .scaleEffect(1.18)
                        .clipped()
                        .transition(.opacity)
                }
                LinearGradient(
                    stops: [
                        .init(color: Self.veilInk.opacity(0.42), location: 0),
                        .init(color: Self.veilInk.opacity(0.62), location: 0.55),
                        .init(color: Self.veilInk.opacity(0.82), location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.6), value: backdrop)
        }
    }
}

/// Five thin progress bars above each step's heading.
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

/// Centred step heading (progress bars + display title + body line) shared by
/// all five steps. Rendering the progress bars inline keeps them visible on
/// iPhone Duo Closed (where the toolbar's principal slot is omitted) without
/// reserving extra top navigation-bar chrome.
struct WelcomeStepHead: View {
    let title: String
    let bodyText: String
    var stepIndex: Int? = nil
    var stepTotal: Int = 5
    var stepLabel: String = ""

    var body: some View {
        VStack(spacing: Spacing.s8) {
            if let stepIndex {
                WelcomeStepIndicator(
                    index: stepIndex,
                    total: stepTotal,
                    label: stepLabel
                )
                .padding(.bottom, Spacing.s4)
            }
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
