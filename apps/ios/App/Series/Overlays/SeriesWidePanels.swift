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

    @State private var creditsCount: String?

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

            InspectorOverlay(
                item: inspectorPanel,
                title: { Self.title(of: $0, series: series) },
                subtitle: { subtitle(of: $0) },
                onClose: onClose
            ) { panel in
                inspectorContent(panel)
            }
            .zIndex(0)
        }
    }

    // MARK: - Inspector

    @ViewBuilder
    private func inspectorContent(_ panel: SeriesSheet) -> some View {
        switch panel {
        case .credits:
            CreditsPanelBody(series: series, inInspector: true) { count in
                creditsCount = count
            }
        case .storyline:
            SynopsisPanelBody(text: series.description)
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
