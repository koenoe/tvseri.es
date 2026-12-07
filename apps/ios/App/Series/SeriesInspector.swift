import Core
import SwiftUI

/// In-page panels (`Overlays · Panels`, `Show · Remote`, Closed Duo sheets)
/// that stay clear of the Duo's vertical bar and fold:
/// - **Open wide (`kitWide`):** right-pane inspector starting right of the
///   fold (`x 495` to the trailing edge) for Cast & crew / Synopsis, and a
///   compact 336 pt floating white card beside `⋯` for Remote.
/// - **Closed (`pose == .closed`):** every series bottom sheet (`credits`,
///   `storyline`, `remote`, `episode`) shares `ClosedBottomCard`, clearing the
///   right vertical tab bar consistently.
struct SeriesInspector: View {
    enum Panel: Equatable {
        case credits
        case storyline
        case circle
        case upTo
        case remote
        case episode(Episode.Ref)

        var isEpisode: Bool {
            if case .episode = self { return true }
            return false
        }
    }

    let page: SeriesPage
    let series: Series
    let toast: ToastCenter
    let panel: Panel?
    /// Measured `.global` frame of the `⋯` toolbar button so Open Wide's
    /// floating Remote card morphs directly out of (and back into) it.
    var remoteAnchor: CGRect = .zero
    let onOpenHistory: (Int?) -> Void
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var creditsCount: String?
    @State private var inspectorDragX: CGFloat = 0
    @State private var inspectorSwiping = false

    var body: some View {
        ZStack {
            if kitWide {
                RemotePopoverOverlay(
                    series: series,
                    page: page,
                    toast: toast,
                    isPresented: panel == .remote,
                    anchorFrame: remoteAnchor,
                    onOpenHistory: { onOpenHistory(page.selectedSeason) },
                    onClose: onClose
                )
                .zIndex(2)

                wideEpisodeOverlay
                    .zIndex(3)

                let inspectorPanel: Panel? = if let panel, panel != .remote, !panel.isEpisode { panel } else { nil }
                if inspectorPanel != nil {
                    // Dim and block interaction on the left show screen while
                    // the right-pane inspector is open; tapping outside closes.
                    let scrimOpacity = 0.28 * max(0, 1 - Double(max(0, inspectorDragX) / 300))
                    Color.black.opacity(scrimOpacity)
                        .ignoresSafeArea()
                        .contentShape(.rect)
                        .onTapGesture { onClose() }
                        .accessibilityHidden(true)
                        .transition(.opacity)
                        .zIndex(0)
                }

                if let inspectorPanel {
                    wideInspector(inspectorPanel)
                        .zIndex(1)
                }
            } else {
                closedCardHost
            }
        }
        // Prevent the enclosing NavigationStack's swipe/zoom-back gestures from
        // firing while scrolling or interacting inside an open overlay.
        .background {
            NavigationPopLock(locked: panel != nil)
                .frame(width: 0, height: 0)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        .onChange(of: panel) { _, next in
            if next != nil {
                inspectorDragX = 0
                inspectorSwiping = false
            }
        }
    }

    // MARK: - Open Wide Episode (full-width bar-clearing modal, no swipe-down)

    @ViewBuilder
    private var wideEpisodeOverlay: some View {
        let episodeRef: Episode.Ref? = if case let .episode(ref) = panel { ref } else { nil }
        let shape = RoundedRectangle(cornerRadius: 34)

        ZStack {
            if episodeRef != nil {
                Color.black.opacity(0.36)
                    .ignoresSafeArea()
                    .contentShape(.rect)
                    .onTapGesture { onClose() }
                    .accessibilityHidden(true)
                    .transition(.opacity)
                    .zIndex(0)
            }

            if let episodeRef {
                EpisodeSheet(
                    series: series,
                    start: episodeRef,
                    page: page,
                    toast: toast,
                    onOpenHistory: { onOpenHistory($0) },
                    onClose: onClose
                )
                .background { Color(ink: series.art.backdropColor) }
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.18), lineWidth: 0.5)
                            .allowsHitTesting(false)
                    }
                    .clipShape(shape)
                    .shadow(color: .black.opacity(0.42), radius: 28, y: 12)
                    .padding(Spacing.s8)
                    .accessibilityAddTraits(.isModal)
                    .accessibilityAction(.escape) { onClose() }
                    .transition(
                        reduceMotion
                            ? .opacity
                            : .scale(scale: 0.96).combined(with: .opacity)
                    )
                    .zIndex(1)
            }
        }
        .ignoresSafeArea(.container, edges: .bottom)
        .allowsHitTesting(episodeRef != nil)
    }

    // MARK: - Open Wide (right-pane inspector starting right of the fold)

    private func wideInspector(_ panel: Panel) -> some View {
        HStack(spacing: 0) {
            Color.clear
                .frame(width: leftClearance)
                .allowsHitTesting(false)
            widePanelBody(panel)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .offset(x: max(0, inspectorDragX))
                .simultaneousGesture(inspectorRightSwipe)
        }
        .accessibilityElement(children: .contain)
        .transition(.move(edge: .trailing))
    }

    /// Horizontal-only swipe right to dismiss the Open Wide right-pane
    /// inspector without interfering with vertical scrolling inside it.
    private var inspectorRightSwipe: some Gesture {
        DragGesture(minimumDistance: 16)
            .onChanged { value in
                let dx = value.translation.width
                let dy = abs(value.translation.height)
                if !inspectorSwiping {
                    guard dx > 20, dx > dy * 1.6 else { return }
                    inspectorSwiping = true
                }
                inspectorDragX = max(0, dx)
            }
            .onEnded { value in
                guard inspectorSwiping else { return }
                inspectorSwiping = false
                let dx = value.translation.width
                let predicted = value.predictedEndTranslation.width
                if dx > 90 || predicted > 180 {
                    onClose()
                } else {
                    withAnimation(.snappy(duration: 0.25)) {
                        inspectorDragX = 0
                    }
                }
            }
    }

    /// Leading page margin + leading pane + fold band = trailing edge of the
    /// fold (`x 495` on the 951 pt Duo).
    private var leftClearance: CGFloat {
        guard let leadingPane else { return 0 }
        return Spacing.page + leadingPane + Spacing.foldGap
    }

    private func widePanelBody(_ panel: Panel) -> some View {
        VStack(spacing: 0) {
            header(for: panel, showSubtitle: true)
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)
            panelContent(panel, inInspector: true)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background {
            PanelMaterialFill()
                .ignoresSafeArea(.container, edges: [.top, .bottom, .trailing])
        }
        .overlay(alignment: .leading) {
            Rectangle()
                .fill(.white.opacity(0.14))
                .frame(width: 0.5)
                .ignoresSafeArea(.container, edges: [.top, .bottom])
        }
    }

    // MARK: - Closed Duo (unified bar-clearing bottom card)

    private var closedCardHost: some View {
        ClosedBottomCard(
            item: panel,
            sizing: { panel in
                switch panel {
                case .credits, .circle: .expandable
                case .storyline, .remote: .fit
                case .episode, .upTo: .large
                }
            },
            lightSurface: { $0 == .remote },
            overlayGrabber: { $0.isEpisode },
            onClose: onClose
        ) { panel in
            switch panel {
            case .episode, .upTo:
                EmptyView()
            case .credits, .storyline, .circle, .remote:
                let isLight = panel == .remote
                VStack(spacing: 0) {
                    header(for: panel, showSubtitle: false, lightSurface: isLight)
                    if !isLight {
                        Rectangle()
                            .fill(.white.opacity(0.08))
                            .frame(height: 0.5)
                    }
                }
            }
        } content: { panel, maxHeight in
            closedContent(panel, maxHeight: maxHeight)
        } background: { panel, expanded in
            switch panel {
            case .episode:
                Color(ink: series.art.backdropColor)
            case .remote:
                Color.white
            case .credits, .circle:
                ZStack {
                    CardLiquidGlassFill()
                    Color(ink: series.art.backdropColor)
                        .opacity(expanded ? 1 : 0)
                }
                .animation(.snappy(duration: 0.28), value: expanded)
            case .storyline, .upTo:
                CardLiquidGlassFill()
            }
        }
    }

    @ViewBuilder
    private func closedContent(_ panel: Panel, maxHeight: CGFloat) -> some View {
        switch panel {
        case .credits:
            CreditsPanelBody(series: series, inInspector: false) { count in
                creditsCount = count
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .storyline:
            let paragraphs = SynopsisParagraphs(text: series.description)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Spacing.s20)
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s24 + Spacing.s4)
                .fixedSize(horizontal: false, vertical: true)
            CappedHeightLayout(maxHeight: maxHeight) {
                ViewThatFits(in: .vertical) {
                    paragraphs
                    ScrollView {
                        paragraphs
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                }
            }
        case .circle:
            if let me = page.me {
                CirclePanelBody(me: me, inInspector: false)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        case .upTo:
            UpToSheet(page: page, series: series, toast: toast, onClose: onClose)
        case .remote:
            let keys = RemoteContent(
                series: series,
                page: page,
                toast: toast,
                onOpenHistory: { onOpenHistory(page.selectedSeason) },
                onClose: onClose
            )
            .padding(.horizontal, Spacing.s16)
            .padding(.top, Spacing.s4)
            .padding(.bottom, Spacing.s20)
            .environment(\.remoteDensity, .compactSheet)
            .tint(Color(.ink))
            CappedHeightLayout(maxHeight: maxHeight) {
                ViewThatFits(in: .vertical) {
                    keys
                    ScrollView {
                        keys
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                }
            }
        case let .episode(ref):
            EpisodeSheet(
                series: series,
                start: ref,
                page: page,
                toast: toast,
                onOpenHistory: { onOpenHistory($0) },
                onClose: onClose
            )
        }
    }

    @ViewBuilder
    private func panelContent(_ panel: Panel, inInspector: Bool) -> some View {
        switch panel {
        case .credits:
            CreditsPanelBody(series: series, inInspector: inInspector) { count in
                creditsCount = count
            }
        case .storyline:
            SynopsisPanelBody(series: series)
        case .circle:
            if let me = page.me {
                CirclePanelBody(me: me, inInspector: inInspector)
            }
        case .remote, .episode, .upTo:
            EmptyView()
        }
    }

    /// Matches Apple HIG & `DESIGN.md` (leading Close circle, 30 pt in a 44 pt
    /// target, with centred SF inline title and optional open-wide subtitle).
    private func header(for panel: Panel, showSubtitle: Bool, lightSurface: Bool = false) -> some View {
        let subtitle = subtitle(for: panel)
        return ZStack {
            VStack(spacing: Spacing.s2) {
                Text(headerTitle(for: panel))
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(lightSurface ? Color.rkText : .white)
                    .lineLimit(1)
                if showSubtitle && !subtitle.isEmpty {
                    Text(subtitle)
                        .font(.system(size: 13))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }
            .padding(.horizontal, 56)

            HStack {
                Button(action: onClose) {
                    Image(systemName: "xmark")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(lightSurface ? Color.rkText : .white)
                        .frame(width: 30, height: 30)
                        .background {
                            if lightSurface {
                                Circle().fill(Color.rkKey)
                            }
                        }
                        .modifier(HeaderCloseGlass(enabled: !lightSurface))
                        .frame(width: 44, height: 44)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(.close))
                .keyboardShortcut(.cancelAction)
                Spacer(minLength: 0)
            }
            .padding(.leading, Spacing.s12)
        }
        .frame(height: lightSurface ? 48 : 52)
    }

    private func headerTitle(for panel: Panel) -> String {
        switch panel {
        case .credits: String(localized: .allCastAndCrew)
        case .storyline: String(localized: .synopsis)
        case .circle: "Your circle"
        case .upTo: "I'm up to…"
        case .remote, .episode: series.title
        }
    }

    private func subtitle(for panel: Panel) -> String {
        switch panel {
        case .credits:
            if let creditsCount, !creditsCount.isEmpty {
                return "\(series.title) · \(creditsCount)"
            }
            return series.title
        case .storyline, .circle, .upTo, .remote, .episode:
            return series.title
        }
    }
}

private struct HeaderCloseGlass: ViewModifier {
    let enabled: Bool

    func body(content: Content) -> some View {
        if enabled {
            content.glassEffect(.regular.interactive(), in: .circle)
        } else {
            content
        }
    }
}
