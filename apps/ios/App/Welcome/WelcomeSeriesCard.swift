import Core
import SwiftUI

enum WelcomeCardFocus: Hashable { case answer, back }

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
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.dismiss) private var dismiss
    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.windowSize) private var windowSize
    @Environment(\.dynamicTypeSize) private var typeSize

    @State private var page: SeriesPage?
    @State private var selectedSeason = 1
    @State private var historyFailed = false
    @AccessibilityFocusState(for: .voiceOver) private var focus: WelcomeCardFocus?
    @State private var direction: CGFloat?
    @State private var measured: OpeningSize?

    private var pickingUpTo: Bool { direction == 1 }

    private var isRegular: Bool {
        onClose != nil && horizontalSizeClass == .regular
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
                    VStack(spacing: 0) {
                        closedBar(onClose: onClose)
                            .fixedSize(horizontal: false, vertical: true)
                        CappedScroll(maxHeight: maxCardHeight, fit: .opening) {
                            ClosedCardDragSurface {
                                cardStage
                                    .padding(.horizontal, Spacing.page)
                                    .padding(.bottom, Spacing.s24)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                            }
                        }
                    }
                    .frame(maxHeight: maxCardHeight)
                    .background { backdrop }
                    .recordsSnapshotFrame("welcome-card")
                } else {
                    VStack(spacing: 0) {
                        closedBar(onClose: onClose)
                        ScrollView {
                            paddedStage
                        }
                        .scrollIndicators(.hidden)
                        .scrollBounceBehavior(.basedOnSize)
                        .modifier(CardScrollPosition(enabled: true))
                        .defaultScrollAnchor(.bottom, for: .alignment)
                    }
                    .background { backdrop }
                }
            } else {
                paddedStage
                    .fittedSheet(limit: .opening) { dismiss() }
                    .presentationContentInteraction(.scrolls)
                    .presentationBackground { backdrop }
            }
        }
        .environment(\.cardScrollEdge, pickingUpTo ? .top : .bottom)
        .task(id: tile.seriesId) { await load() }
    }

    private var paddedStage: some View {
        cardStage
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: .infinity, alignment: .leading)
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

    /// Measure both pages once per window and text size. An unknown
    /// season count needs room for either picker until the series lands.
    private var cardStage: some View {
        let floor = measured.flatMap { $0.window == windowSize && $0.typeSize == typeSize ? $0.height : nil }
        let unknown = tile.premiere == nil && tile.seasons == nil && resolvedSeries == nil && history == nil
        let offersPicker = unknown || WelcomeCardAnswers.offersPicker(part: part, premiere: tile.premiere, seasons: offeredSeasons)
        return ZStack(alignment: .bottomLeading) {
            if floor == nil, offersPicker {
                Group {
                    if pickingUpTo {
                        seriesPage.padding(.top, maxCardHeight == nil ? 0 : 96)
                    } else {
                        pickerPage
                    }
                }
                .hidden()
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
            Group {
                if pickingUpTo {
                    pickerPage
                        .recordsSnapshotFrame("welcome-card-picker")
                } else {
                    seriesPage
                        .recordsSnapshotFrame("welcome-card-series")
                        .padding(.top, maxCardHeight == nil ? 0 : 96)
                }
            }
            .welcomeStepArrives(direction, inCard: true)
            .replacedAtOnce(id: pickingUpTo)
        }
        .frame(minHeight: floor, alignment: .bottomLeading)
        .onGeometryChange(for: OpeningSize.self) { [windowSize, typeSize] proxy in
            OpeningSize(window: windowSize, typeSize: typeSize, height: proxy.size.height)
        } action: { next in
            if floor == nil, next.height > 0 { measured = next }
        }
        .onChange(of: pickingUpTo) { _, picking in focus = picking ? .back : .answer }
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
                focus: $focus,
                onPick: { direction = 1 },
                onAnswer: submit
            )
        }
        .retryOverlay(resolvedSeries == nil && page?.failure != nil) {
            RetryLine(message: .sectionUnavailable(tile.title), detail: nil, look: .row) { await load() }
        }
        // Open wide the words keep a readable line; the picker takes the card's width.
        .frame(maxWidth: isRegular ? 640 : .infinity, alignment: .leading)
    }

    private var history: SeriesHistory? {
        model.phase == .signedIn ? model.seriesStore.existing(tile.seriesId)?.history : nil
    }

    private var pickerPage: some View {
        WelcomeCardPickerPage(
            part: part,
            welcome: welcome,
            history: history,
            historyFailed: historyFailed,
            room: .init(history: history, series: resolvedSeries, seasons: offeredSeasons),
            focus: $focus,
            seasons: offeredSeasons,
            selectedSeason: $selectedSeason,
            onBack: { direction = -1 },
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
        guard let series = created.series else { return }
        if !series.art.backdrop.isEmpty {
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
        if let history {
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
