import Core
import SwiftUI

/// Shared poster-grid step for Step 2 (Watching) and Step 3 (Watched).
/// - Watching: tap any poster to open `WelcomeSeriesCard` and say where you're up to.
/// - Watched: tabs (`On your services`, `Top rated`, `Trending`), tap a poster to
///   toggle "Seen it all" with Undo toast, or tap its layers badge to pick a season.
///
/// The body never reads the search's query, only whether there is one
/// (`WelcomeGridSearch.hasQuery`): a keystroke re-draws the field and the
/// search's task (`WelcomeGridSearchRunner`), never the grid.
struct WelcomeGridStep: View {
    let part: SetupPart
    let welcome: Welcome
    let session: WelcomeSession
    let search: WelcomeGridSearch
    let onFocusArt: (String, String?) -> Void
    let onOpenCard: (WelcomeTile) -> Void
    let onRunAnswer: (WelcomeAnswer, WelcomeTile, SeriesPage) async -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    private var activeList: WelcomeList {
        part == .watching ? .watching : session.watchedList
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

                if search.hasQuery {
                    WelcomeGridSearchResults(part: part, welcome: welcome, session: session) { tiles in
                        posterGrid(tiles, whole: true)
                    }
                } else {
                    WelcomeSuggestionsGrid(part: part, list: activeList, welcome: welcome, session: session) { tiles, whole in
                        posterGrid(tiles, whole: whole)
                    }
                }
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .background { WelcomeGridSearchRunner(part: part, session: session, search: search) }
        .task(id: activeList) {
            if session.grid(activeList).tiles.isEmpty {
                await session.loadPage(activeList, model: model)
            }
            if pose != .closed,
               session.suggestions(session.grid(activeList).tiles, for: part).count < 18,
               session.grid(activeList).nextPage != nil,
               !session.grid(activeList).loading
            {
                await session.loadPage(activeList, model: model)
            }
        }
    }

    private func posterGrid(_ tiles: [WelcomeTile], whole: Bool) -> WelcomePosterGrid {
        WelcomePosterGrid(
            tiles: tiles,
            whole: whole,
            part: part,
            welcome: welcome,
            session: session,
            onTap: handleTap,
            onSeasons: onOpenCard
        )
    }

    // MARK: Actions

    private func handleTap(_ tile: WelcomeTile) {
        let standing = session.standing(tile.seriesId, on: part)
        // Held for the other step: its card says where it stands here.
        if standing == .held {
            onOpenCard(tile)
            return
        }
        if standing == .ticked {
            Task {
                let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
                await onRunAnswer(.remove, tile, page)
            }
            return
        }
        if part == .watching || tile.premiere != nil {
            onOpenCard(tile)
            return
        }
        Task {
            let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
            await onRunAnswer(.seenAll, tile, page)
            if session.lastTapped == tile.seriesId,
               let series = page.series,
               !series.art.backdrop.isEmpty {
                onFocusArt(series.art.backdrop, series.art.backdropColor)
            }
        }
    }

    private var currentRegion: String {
        model.me?.region ?? Locale.appRegion
    }
}

/// Runs the search 150 ms after typing stops, on its own: the one view that
/// reads the query, so a keystroke invalidates it alone.
private struct WelcomeGridSearchRunner: View {
    let part: SetupPart
    let session: WelcomeSession
    let search: WelcomeGridSearch

    @Environment(AppModel.self) private var model

    var body: some View {
        Color.clear
            .task(id: search.query) {
                let trimmed = search.query.trimmingCharacters(in: .whitespacesAndNewlines)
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
    }
}
