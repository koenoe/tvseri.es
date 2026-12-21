import Core
import SwiftUI

/// Overlay target for presenting `WelcomeSeriesCard` through `DuoOverlayHost`,
/// as `EpisodeSheet` on every pose:
/// - Held tall (iPhone / Duo Tall): the fitted `.sheet`, without
///   `EpisodeSheet`'s zoom: the sheet whose detents hung on a turn
///   (bb710872a) keeps the plain sheet until a turn with the zoom is proven
///   on the device
/// - Closed Duo: bar-clearing `ClosedBottomCard` (large, overlay grabber)
/// - Open wide Duo: `WideModalOverlay` (scale + fade modal, rotation-safe)
struct WelcomeCardOverlay: @MainActor DuoOverlay {
    let part: SetupPart
    let tile: WelcomeTile

    var id: Int { tile.seriesId }
    var wideForm: DuoWideForm { .modal }
    var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit, overlayGrabber: true) }
}

/// Native series focus card for Watching ("I'm up to…", "Just started",
/// or "Watchlist" for upcoming) and Watched ("All of it", "Stopped after Sn",
/// "Stopped part way…" for a series of one season):
/// two pages, the series (`WelcomeCardSeriesPage`) and its picker
/// (`WelcomeCardPickerPage`), on the series' backdrop
/// (`WelcomeCardBackdrop`).
///
/// Shares `EpisodeSheet`'s three-pose presentation (`DuoOverlayHost`) and
/// `SeriesHero`'s `HeroShade` backdrop dissolve so the card opens and closes
/// identically to the episode modal on every pose.
struct WelcomeSeriesCard: View {
    let part: SetupPart
    let tile: WelcomeTile
    let welcome: Welcome
    let onBackdrop: (String, String?) -> Void
    let onAnswer: (WelcomeAnswer, SeriesPage) -> Void
    /// Provided when hosted inside `ClosedBottomCard` (Closed Duo) or
    /// `WideModalOverlay` (Open Wide); `nil` when presented via `.sheet` on Held Tall.
    var onClose: (() -> Void)? = nil
    /// Provided inside `ClosedBottomCard` (`sizing: .fit`) so the card hugs its
    /// content height up to `maxCardHeight` instead of stretching full height.
    var maxCardHeight: CGFloat? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.displayScale) private var displayScale
    @Environment(\.dismiss) private var dismiss
    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.welcomeCardSwapStill) private var swapStill
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var page: SeriesPage?
    @State private var pickingUpTo = false
    /// The picker was opened: from then on the card never shrinks.
    @State private var holdsHeight = false
    @State private var selectedSeason = 1
    @State private var historyFailed = false
    /// Held tall, the card and the sheet's bar over it (`measuresFittedSheet`).
    @State private var measuredHeight: CGFloat = 0

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var resolvedSeries: Series? {
        if let series = page?.series { return series }
        let region = model.welcomeRegion
        return model.cached(.series(tile.seriesId, region: region))
    }

    var body: some View {
        Group {
            if let onClose {
                if let maxCardHeight {
                    CappedScroll(maxHeight: maxCardHeight) {
                        ClosedCardDragSurface {
                            VStack(alignment: .leading, spacing: 0) {
                                closedBar(onClose: onClose)
                                cardStage
                                    .padding(.horizontal, Spacing.page)
                                    .padding(.top, 96)
                                    .padding(.bottom, Spacing.s24)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .background { backdrop }
                    .recordsSnapshotFrame("welcome-card")
                } else {
                    VStack(spacing: 0) {
                        closedBar(onClose: onClose)
                        scrollableCardStage
                    }
                    .background { backdrop }
                }
            } else {
                NavigationStack {
                    scrollableCardStage
                        .containerBackground(.clear, for: .navigation)
                        .sheetChrome()
                        .toolbar {
                            SheetClose { dismiss() }
                        }
                }
                // Held tall the sheet fits the card (DESIGN.md, Sheets): it
                // rises at the ghosts' height, then springs as the card does
                // to the series landing and to each page swapped in.
                .fittedSheetDetents(
                    measured: measuredHeight,
                    estimate: sheetEstimate,
                    resizing: reduceMotion ? nil : PageSwap.resize
                )
                .presentationDragIndicator(.visible)
                .duoSheetPlacement()
                .presentationContentInteraction(.scrolls)
                .presentationBackground { backdrop }
            }
        }
        .task(id: tile.seriesId) { await load() }
    }

    /// The card's height, measured only where the sheet is the form (held
    /// tall, an upright iPhone): a turn or an unfold
    /// moves the card to another form (`DuoOverlayHost`), and a detent
    /// changed while the sheet rotates held UIKit's layout for good
    /// (`bb710872a`).
    private var measuring: Binding<CGFloat>? {
        Self.measuresAsSheet(pose: pose, windowSafeTop: windowSafeTop, isSheet: onClose == nil) ? $measuredHeight : nil
    }

    static func measuresAsSheet(pose: Pose, windowSafeTop: CGFloat, isSheet: Bool) -> Bool {
        isSheet && pose.tabBarAtFoot(windowSafeTop: windowSafeTop)
    }

    /// The sheet's first detent: the ghost page in the stage's padding,
    /// under the bar, rounded up as the measure is.
    private var sheetEstimate: CGFloat {
        let page = WelcomeCardLayout.ghostHeight(
            compact: !isRegular,
            isOut: tile.premiere == nil,
            wide: kitWide,
            typeSize: typeSize,
            displayScale: displayScale
        )
        return (Spacing.s16 + page + Spacing.s24 + FittedSheet.barEstimate).rounded(.up)
    }

    private var scrollableCardStage: some View {
        ScrollView {
            cardStage
                .frame(maxWidth: isRegular ? 640 : .infinity, alignment: .bottomLeading)
                .padding(.horizontal, Spacing.page)
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s24)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
        // Short content sits on the card's foot; not on a fitted sheet,
        // where it fills the sheet, and the anchor's top padding would be
        // measured as content (`measuresFittedSheet`).
        .defaultScrollAnchor(measuring == nil ? .bottom : nil, for: .alignment)
        .measuresFittedSheet(measuring)
    }

    private func closedBar(onClose: @escaping () -> Void) -> some View {
        HStack {
            CloseCircleButton(action: onClose)
                .foregroundStyle(.white)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.top, closedCardDrag != nil ? Spacing.s20 : Spacing.s16)
        .padding(.bottom, Spacing.s8)
        .contentShape(.rect)
        .closedCardHeaderDrag(closedCardDrag)
        .recordsSnapshotFrame("welcome-card-header")
    }

    private var backdrop: some View {
        WelcomeCardBackdrop(
            colorHex: resolvedSeries?.art.backdropColor ?? tile.backdropColor ?? "",
            backdrop: resolvedSeries?.art.backdrop ?? "",
            isRegular: isRegular
        )
    }

    // MARK: Pages

    /// The card's two pages: the series and, from "I'm up to…" (or
    /// Watched's season pick), Back over the glass picker. One is drawn at
    /// a time (`PageSwapStage`): the series leaves, then the picker rises
    /// in, so no two pages of text are ever drawn over each other. The card
    /// keeps its height (`heldHeight`): it never shrinks while it's open.
    private var cardStage: some View {
        let still = swapStill.map { PageSwap.Still(from: CardPage.series, progress: $0) }
        let shown: CardPage = still != nil || pickingUpTo ? .picker : .series
        return PageSwapStage(page: shown, still: still) { drawn in
            switch drawn {
            case .series:
                seriesPage
                    .recordsSnapshotFrame("welcome-card-series")
            case .picker:
                pickerPage
                    .recordsSnapshotFrame("welcome-card-picker")
            }
        }
        .heldHeight(holdsHeight)
    }

    private enum CardPage: Hashable {
        case series, picker
    }

    private var seriesPage: some View {
        WelcomeCardSeriesPage(
            series: resolvedSeries,
            provider: page?.me?.provider ?? resolvedSeries?.provider,
            isOut: tile.premiere == nil
        ) {
            WelcomeCardAnswers(
                part: part,
                premiere: tile.premiere,
                welcome: welcome,
                seasons: offeredSeasons,
                onPick: {
                    holdsHeight = true
                    pickingUpTo = true
                },
                onAnswer: submit
            )
        }
    }

    private var pickerPage: some View {
        WelcomeCardPickerPage(
            part: part,
            welcome: welcome,
            history: page?.history,
            historyFailed: historyFailed,
            ghostChips: Series.SeasonOption.ghostChips(resolvedSeries?.seasons.first { $0.number == selectedSeason }),
            seasons: offeredSeasons,
            selectedSeason: $selectedSeason,
            onBack: { pickingUpTo = false },
            onRetry: retryHistory,
            onAnswer: submit
        )
    }

    // MARK: Loading

    private func load() async {
        let region = model.welcomeRegion
        let created = SeriesPage(id: tile.seriesId, region: region, model: model)
        page = created
        historyFailed = false
        await created.load()
        if let series = created.series, !series.art.backdrop.isEmpty {
            onBackdrop(series.art.backdrop, series.art.backdropColor)
        }
        if created.history == nil {
            await retryHistory()
        } else {
            pickFirstSeason()
        }
    }

    private func retryHistory() async {
        guard let page else { return }
        historyFailed = false
        do {
            _ = try await page.loadHistory()
            pickFirstSeason()
        } catch {
            if !Task.isCancelled {
                historyFailed = true
            }
        }
    }

    private func pickFirstSeason() {
        if let first = page?.history?.seasonsToOffer.first {
            selectedSeason = first
        }
    }

    /// The viewer's seasons once read, the series' before, and the tile's
    /// count while the card loads, so the answers (the stops, or Stopped
    /// part way…, and their note) take their shape on the first frame (the
    /// web's `cardSeasons`).
    private var offeredSeasons: [Int] {
        if let history = page?.history {
            return history.seasonsToOffer
        }
        if let series = resolvedSeries {
            return series.seasons.filter { $0.number > 0 }.map(\.number).sorted()
        }
        return (0 ..< (tile.seasons ?? 0)).map { $0 + 1 }
    }

    /// Fires the optimistic write and dismisses immediately so taps never wait
    /// on the network.
    private func submit(_ answer: WelcomeAnswer) {
        let region = model.welcomeRegion
        let target = page ?? SeriesPage(id: tile.seriesId, region: region, model: model)
        onAnswer(answer, target)
        if let onClose {
            onClose()
        } else {
            dismiss()
        }
    }
}

extension EnvironmentValues {
    /// Window tests: the series card's swap to its picker, held at this
    /// progress (`PageSwap.Still`); nil, the card swaps live.
    @Entry var welcomeCardSwapStill: Double?
}
