import Core
import SwiftUI

/// Shared poster-grid step for Step 2 (Watching) and Step 3 (Watched).
/// - Watching: tap any poster to open `WelcomeSeriesCard` and say where you're up to.
/// - Watched: tabs (`On your services`, `Top rated`, `Trending`), tap a poster to
///   toggle "Seen it all" with Undo toast, or tap its layers badge to pick a season.
struct WelcomeGridStep: View {
    let part: SetupPart
    let welcome: Welcome
    let session: WelcomeSession
    let query: String
    let onFocusArt: (String, String?) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.toastCenter) private var toast
    @State private var focusedTile: WelcomeTile?

    private var activeList: WelcomeList {
        part == .watching ? .watching : session.watchedList
    }

    private var grid: WelcomeSession.Grid {
        session.grid(activeList)
    }

    private var searchState: WelcomeSession.Search {
        session.searchState(part)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeStepHead(
                    title: part == .watching ? welcome.watching.title : welcome.watched.title,
                    bodyText: part == .watching ? welcome.watching.body : welcome.watched.body
                )

                if part == .watched, welcome.watched.tabs.count > 1 {
                    SegmentedSwitch(
                        items: welcome.watched.tabs.map { .init(id: $0.list.rawValue, label: $0.label) },
                        selection: session.watchedList.rawValue,
                        label: welcome.watched.title
                    ) { raw in
                        guard let next = WelcomeList(rawValue: raw) else { return }
                        session.watchedList = next
                    }
                    .frame(maxWidth: .infinity, alignment: .center)
                }

                gridContent
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: .infinity)
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
        .scrollEdgeEffectStyle(.soft, for: .bottom)
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .task(id: activeList) {
            if session.grid(activeList).tiles.isEmpty {
                await session.loadPage(activeList, model: model)
            }
            if pose != .closed,
               session.grid(activeList).tiles.count < 18,
               session.grid(activeList).nextPage != nil,
               !session.grid(activeList).loading
            {
                await session.loadPage(activeList, model: model)
            }
        }
        .task(id: query) {
            let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty {
                await session.search("", for: part, model: model)
                return
            }
            do {
                try await Task.sleep(for: .milliseconds(150))
            } catch {
                return
            }
            await session.search(trimmed, for: part, model: model)
        }
        .sheet(item: $focusedTile) { tile in
            WelcomeSeriesCard(
                part: part,
                tile: tile,
                welcome: welcome,
                onBackdrop: { backdrop, color in
                    onFocusArt(backdrop, color)
                },
                onAnswer: { answer, page in
                    Task { await runAnswer(answer, for: tile, page: page) }
                }
            )
            .environment(\.toastCenter, toast)
        }
    }

    // MARK: Grid

    @ViewBuilder
    private var gridContent: some View {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            switch searchState {
            case .idle, .searching:
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text("Searching…")
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                    ghostGrid
                }
            case .results(_, let items):
                if items.isEmpty {
                    emptyMessage(
                        title: Welcome.fill(welcome.grid.noResults, ["q": trimmed]),
                        body: welcome.grid.noResultsBody
                    )
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        Text("^[\(items.count) result](inflect: true)")
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                        posterGrid(items)
                    }
                }
            case .offline:
                VStack(spacing: Spacing.s12) {
                    emptyMessage(
                        title: "Search needs a connection",
                        body: "You’re offline. The suggestions still work; search comes back with the connection."
                    )
                    Button {
                        Task { await session.search(trimmed, for: part, model: model) }
                    } label: {
                        Text(.tryAgain)
                    }
                    .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                }
            case .failed:
                RetryLine(message: "Search isn’t working right now.") {
                    await session.search(trimmed, for: part, model: model)
                }
            }
        } else if grid.loading && grid.tiles.isEmpty {
            ghostGrid
        } else if grid.failed && grid.tiles.isEmpty {
            RetryLine(message: "The suggestions didn’t load.") {
                await session.loadPage(activeList, model: model)
            }
        } else {
            VStack(spacing: Spacing.s24) {
                VStack(spacing: max(pose.gutter, Spacing.s20)) {
                    posterGrid(grid.tiles)
                    if grid.loading && !grid.tiles.isEmpty {
                        ghostGrid
                    }
                }
                if grid.failed && !grid.tiles.isEmpty {
                    RetryLine(message: "More suggestions didn’t load.") {
                        await session.loadPage(activeList, model: model)
                    }
                } else if grid.nextPage != nil {
                    Button {
                        Task { await session.loadPage(activeList, model: model) }
                    } label: {
                        HStack(spacing: Spacing.s8) {
                            if grid.loading {
                                ProgressView()
                                    .tint(.white)
                                    .controlSize(.small)
                            }
                            Text(verbatim: welcome.grid.showMore)
                        }
                    }
                    .buttonStyle(.borderedCapsule(.md, leadingIcon: false))
                    .disabled(grid.loading)
                } else if !grid.tiles.isEmpty {
                    Text(verbatim: welcome.grid.end)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                        .multilineTextAlignment(.center)
                }
            }
        }
    }

    private func posterGrid(_ tiles: [WelcomeTile]) -> some View {
        LazyVGrid(columns: posterColumns, spacing: max(pose.gutter, Spacing.s20)) {
            ForEach(tiles) { tile in
                let liveState = session.state(tile.seriesId) ?? tile.state
                WelcomePosterTile(
                    tile: tile,
                    state: liveState,
                    mode: part,
                    heldOnWatching: part == .watched && session.isWatching(tile.seriesId),
                    onWatching: welcome.watched.onWatching,
                    onTap: { handleTap(tile) },
                    onSeasons: { focusedTile = tile }
                )
            }
        }
    }

    private var ghostGrid: some View {
        LazyVGrid(columns: posterColumns, spacing: max(pose.gutter, Spacing.s20)) {
            ForEach(0..<12, id: \.self) { _ in
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 10))
                        .aspectRatio(2 / 3, contentMode: .fit)
                    GhostLine(.caption, width: .fraction(0.75))
                }
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private var posterColumns: [GridItem] {
        let count = WelcomeLayout.posterColumnCount(for: pose, kitWide: kitWide)
        return Array(repeating: GridItem(.flexible(), spacing: pose.gutter, alignment: .top), count: count)
    }

    private func emptyMessage(title: String, body: String) -> some View {
        VStack(spacing: Spacing.s6) {
            Text(verbatim: title)
                .kitFont(.body, weight: .medium)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
            Text(verbatim: body)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
                .multilineTextAlignment(.center)
        }
        .padding(.vertical, Spacing.s32)
    }

    // MARK: Actions

    private func handleTap(_ tile: WelcomeTile) {
        let current = session.state(tile.seriesId) ?? tile.state
        if current != nil {
            Task {
                let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
                await runAnswer(.remove, for: tile, page: page)
            }
            return
        }
        if part == .watching || tile.premiere != nil {
            focusedTile = tile
            return
        }
        Task {
            let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
            await runAnswer(.seenAll, for: tile, page: page)
            if session.lastTapped == tile.seriesId,
               let series = page.series,
               !series.art.backdrop.isEmpty {
                onFocusArt(series.art.backdrop, series.art.backdropColor)
            }
        }
    }

    private func runAnswer(_ answer: WelcomeAnswer, for tile: WelcomeTile, page: SeriesPage) async {
        guard let result = await session.answer(answer, page: page, in: part, model: model) else {
            return
        }
        switch result.outcome {
        case .saved, .savedUnread:
            if let message = result.toast {
                if result.undo.isEmpty {
                    toast?.show(message)
                } else {
                    let currentPart = part
                    let currentModel = model
                    let currentToast = toast
                    toast?.show(
                        message,
                        undoLabel: String(localized: .undo),
                        undo: {
                            guard let undoResult = await session.undo(result, page: page, in: currentPart, model: currentModel) else {
                                return
                            }
                            switch undoResult.outcome {
                            case .signedOut:
                                currentToast?.showSignIn()
                            case .failed:
                                currentToast?.show(undoResult.failureMessage ?? String(localized: .saveFailed), isError: true)
                            case .saved, .savedUnread, .refused:
                                break
                            }
                        }
                    )
                }
            }
        case .signedOut:
            toast?.showSignIn()
        case .failed:
            toast?.show(String(localized: .saveFailed), isError: true)
        case .refused:
            break
        }
    }

    private var currentRegion: String {
        model.me?.region ?? Locale.appRegion
    }
}
