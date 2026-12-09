import Core
import SwiftUI

/// Open wide, a series page's panels (`Overlays · Panels`, `Show · Remote`):
/// the Remote's 336 pt card out of the bar's ⋯, the episode and watch
/// history modals, and the inspector right of the fold (`x 495` to the
/// trailing edge) for cast, synopsis, your circle and I'm up to…, over a
/// dimmed page that a tap or a swipe right closes.
struct SeriesWidePanels: View {
    let page: SeriesPage
    let series: Series
    let toast: ToastCenter
    let panel: SeriesSheet?
    /// The bar's ⋯ on screen, so the Remote morphs out of it and back.
    var remoteAnchor = CGRect.zero
    var upToInitialTarget: Episode.Ref?
    var episodeStartWithDate = false
    let onEpisodeStep: (Episode.Ref) -> Void
    let onOpenHistory: (Int?) -> Void
    let onClose: () -> Void

    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var creditsCount: String?
    @State private var inspectorDragX: CGFloat = 0
    @State private var inspectorSwiping = false

    var body: some View {
        let episodeRef: Episode.Ref? = if case let .episode(ref) = panel { ref } else { nil }
        let history: WatchHistoryItem? = if case let .history(season) = panel {
            WatchHistoryItem(page: page, series: series, season: season)
        } else {
            nil
        }
        let inspectorPanel: SeriesSheet? = if let panel, panel.wideForm == .inspector { panel } else { nil }

        ZStack {
            RemotePopoverOverlay(
                item: panel == .remote ? SeriesSheet.remote : nil,
                series: { _ in series },
                page: { _ in page },
                toast: toast,
                anchorFrame: { _ in remoteAnchor },
                onOpenHistory: { _ in onOpenHistory(nil) },
                onClose: onClose
            )
            .zIndex(2)

            WideModalOverlay(item: episodeRef, onClose: onClose) { ref in
                EpisodeSheet(
                    series: series,
                    start: ref,
                    startWithDatePicker: episodeStartWithDate,
                    page: page,
                    toast: toast,
                    onStep: onEpisodeStep,
                    onOpenHistory: { onOpenHistory($0) },
                    onClose: onClose
                )
            } background: { _ in
                Color(ink: series.art.backdropColor)
            }
            .zIndex(3)

            WatchHistoryModal(history: history, toast: toast, onClose: onClose)
                .zIndex(4)

            if inspectorPanel != nil {
                // Dims the page left of the inspector and blocks it; a tap closes.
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
                inspector(inspectorPanel)
                    .zIndex(1)
            }
        }
        .onChange(of: panel) { _, next in
            if next != nil {
                inspectorDragX = 0
                inspectorSwiping = false
            }
        }
    }

    // MARK: - Inspector

    private func inspector(_ panel: SeriesSheet) -> some View {
        HStack(spacing: 0) {
            Color.clear
                .frame(width: leftClearance)
                .allowsHitTesting(false)
            inspectorBody(panel)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .offset(x: max(0, inspectorDragX))
                .simultaneousGesture(inspectorRightSwipe)
        }
        .accessibilityElement(children: .contain)
        .transition(reduceMotion ? .opacity : .move(edge: .trailing))
    }

    /// Horizontal-only swipe right to dismiss, leaving vertical scrolling
    /// inside the inspector alone.
    private var inspectorRightSwipe: some Gesture {
        DragGesture(minimumDistance: 16, coordinateSpace: .global)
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

    private func inspectorBody(_ panel: SeriesSheet) -> some View {
        VStack(spacing: 0) {
            OverlayHeader(title: Self.title(of: panel, series: series), subtitle: subtitle(of: panel), onClose: onClose)
            inspectorContent(panel)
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

    @ViewBuilder
    private func inspectorContent(_ panel: SeriesSheet) -> some View {
        switch panel {
        case .credits:
            CreditsPanelBody(series: series, inInspector: true) { count in
                creditsCount = count
            }
        case .storyline:
            SynopsisPanelBody(series: series)
        case .circle:
            if let me = page.me {
                CirclePanelBody(me: me, inInspector: true, onDismissSheet: nil)
            }
        case .upTo:
            ScrollView {
                UpToPanelBody(
                    page: page,
                    series: series,
                    initialTarget: upToInitialTarget,
                    horizontalPadding: Spacing.s24,
                    showQuestionHeading: true,
                    toast: toast,
                    onClose: onClose
                )
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
        case .season, .remote, .episode, .history:
            EmptyView()
        }
    }

    /// A panel's title, closed and open wide.
    static func title(of panel: SeriesSheet, series: Series) -> String {
        switch panel {
        case .credits: String(localized: .allCastAndCrew)
        case .storyline: String(localized: .synopsis)
        case .circle: "Your circle"
        case .upTo: "I’m up to…"
        case .season: String(localized: .seriesSeasonMenu)
        case .remote, .episode, .history: series.title
        }
    }

    /// Open wide, the series under the title; cast and crew counts its people.
    private func subtitle(of panel: SeriesSheet) -> String {
        guard panel == .credits else { return series.title }
        if let creditsCount, !creditsCount.isEmpty {
            return "\(series.title) · \(creditsCount)"
        }
        if let cast = series.cast {
            let extra = cast.more.flatMap { Int($0.filter(\.isNumber)) } ?? 0
            let total = cast.faces.count + extra
            if total > 0 {
                let word = total == 1 ? "person" : "people"
                return "\(series.title) · \(total.formatted()) \(word)"
            }
        }
        return series.title
    }
}
