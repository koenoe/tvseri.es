import Core
import SwiftUI

/// A series page's overlays as a sheet held tall and as the closed card,
/// for its `DuoOverlayHost`; open wide they are `SeriesWidePanels`.
@MainActor
struct SeriesPageOverlays {
    let page: SeriesPage
    let series: Series
    let toast: ToastCenter
    var synopsisColumn: SynopsisColumn?
    var upToInitialTarget: Episode.Ref?
    var episodeStartWithDate = false
    /// The episode tiles' zoom namespace: held tall the episode sheet zooms
    /// out of its tile.
    let episodes: Namespace.ID
    let onEpisodeStep: (Episode.Ref) -> Void
    let onOpenHistory: (Int?) -> Void
    let onClose: () -> Void

    // MARK: - Held tall

    @ViewBuilder
    func sheet(_ sheet: SeriesSheet) -> some View {
        switch sheet {
        case let .episode(ref):
            EpisodeSheet(
                series: series,
                start: ref,
                startWithDatePicker: episodeStartWithDate,
                page: page,
                toast: toast,
                onStep: onEpisodeStep,
                onOpenHistory: { onOpenHistory($0) }
            )
            .navigationTransition(.zoom(sourceID: SeriesSheet.episode(ref), in: episodes))
        case .credits:
            CreditsSheet(series: series, onClose: onClose)
        case .storyline:
            SynopsisSheet(series: series, column: synopsisColumn, onClose: onClose)
        case .circle:
            if let me = page.me {
                CircleSheet(series: series, me: me, onClose: onClose)
            }
        case .remote:
            RemoteSheet(series: series, page: page, toast: toast, onOpenHistory: { onOpenHistory(nil) })
        case .upTo:
            UpToSheet(page: page, series: series, initialTarget: upToInitialTarget, toast: toast, onClose: onClose)
        case .season:
            SeasonSheet(page: page, series: series, selected: page.selectedSeason ?? 1, onSelect: { selectSeason($0) }, onClose: onClose)
        case let .history(season):
            WatchHistorySheet(page: page, series: series, initialSeason: season, toast: toast, asSheet: true, onClose: onClose)
        }
    }

    // MARK: - Closed

    @ViewBuilder
    func cardHeader(_ sheet: SeriesSheet) -> some View {
        switch sheet {
        case .episode, .history:
            EmptyView()
        case .remote:
            OverlayHeader(title: series.title, lightSurface: true, onClose: onClose)
        case .credits, .storyline, .circle, .upTo, .season:
            OverlayHeader(title: SeriesWidePanels.title(of: sheet, series: series), onClose: onClose)
        }
    }

    @ViewBuilder
    func cardBody(_ sheet: SeriesSheet, maxContentHeight: CGFloat) -> some View {
        switch sheet {
        case .credits:
            CreditsPanelBody(series: series, inInspector: false) { _ in }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .storyline:
            let paragraphs = SynopsisParagraphs(text: series.description)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Spacing.s20)
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s24 + Spacing.s4)
                .fixedSize(horizontal: false, vertical: true)
            CappedScroll(maxHeight: maxContentHeight) {
                ClosedCardDragSurface {
                    paragraphs
                }
            }
        case .circle:
            if let me = page.me {
                CirclePanelBody(me: me, inInspector: false, onDismissSheet: onClose)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        case .upTo:
            // A pure body with no `NavigationStack` of its own, sized like
            // the synopsis.
            let body = UpToPanelBody(
                page: page,
                series: series,
                initialTarget: upToInitialTarget,
                horizontalPadding: Spacing.s20,
                showQuestionHeading: true,
                toast: toast,
                onClose: onClose
            )
            CappedScroll(maxHeight: maxContentHeight) {
                body
            }
        case .season:
            SeasonPanelBody(
                page: page,
                series: series,
                selected: page.selectedSeason ?? 1,
                horizontalPadding: Spacing.s20,
                maxScrollHeight: maxContentHeight
            ) { number in
                onClose()
                selectSeason(number)
            }
        case .remote:
            RemoteCardKeys(
                series: series,
                page: page,
                toast: toast,
                onOpenHistory: { onOpenHistory(nil) },
                onClose: onClose,
                maxHeight: maxContentHeight
            )
        case let .episode(ref):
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
        case let .history(season):
            WatchHistorySheet(page: page, series: series, initialSeason: season, toast: toast, asSheet: false, onClose: onClose)
        }
    }

    @ViewBuilder
    func cardFill(_ sheet: SeriesSheet, expanded: Bool) -> some View {
        switch sheet {
        case .episode:
            Color(ink: series.art.backdropColor)
        case .history:
            ExpandingCardFill(expanded: expanded, ground: .watchHistoryGround(series))
        case .remote:
            Color.white
        case .credits, .circle:
            ExpandingCardFill(expanded: expanded, ground: Color(ink: series.art.backdropColor))
        case .storyline, .upTo, .season:
            CardLiquidGlassFill()
        }
    }

    private func selectSeason(_ number: Int) {
        guard number != page.selectedSeason else { return }
        Task { await page.select(season: number) }
    }
}

/// Swipe-down on a closed card's content while it fits; once it scrolls
/// (`CappedScroll` turns scrolling on), a drag scrolls it instead.
private struct ClosedCardDragSurface<Content: View>: View {
    @ViewBuilder let content: () -> Content

    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.cappedScrollFits) private var fits

    var body: some View {
        content()
            .contentShape(.rect)
            .closedCardHeaderDrag(fits ? closedCardDrag : nil)
    }
}
