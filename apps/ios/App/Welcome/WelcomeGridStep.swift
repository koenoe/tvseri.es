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
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var picksExpanded = false
    @State private var focusedTile: WelcomeTile?
    @Namespace private var posterZoom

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
            VStack(spacing: Spacing.s20) {
                WelcomeStepHead(
                    title: part == .watching ? welcome.watching.title : welcome.watched.title,
                    bodyText: part == .watching ? welcome.watching.body : welcome.watched.body
                )

                if part == .watched, welcome.watched.tabs.count > 1 {
                    let tabs = SegmentedSwitch(
                        items: welcome.watched.tabs.map { .init(id: $0.list.rawValue, label: $0.label) },
                        selection: session.watchedList.rawValue,
                        label: welcome.watched.title
                    ) { raw in
                        guard let next = WelcomeList(rawValue: raw) else { return }
                        session.watchedList = next
                    }
                    VStack(spacing: Spacing.s12) {
                        if pose == .closed {
                            tabs
                            picksBar
                        } else {
                            HStack(spacing: Spacing.s12) {
                                tabs
                                Spacer(minLength: Spacing.s12)
                                picksPill
                            }
                            .frame(maxWidth: .infinity, minHeight: 40)
                            picksChips(alignment: .trailing)
                        }
                    }
                } else {
                    picksBar
                }

                gridContent
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose))
            .padding(.top, WelcomeLayout.stepTopPadding(for: pose))
            .padding(.bottom, 96)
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
                state: session.state(tile.seriesId) ?? tile.state,
                welcome: welcome,
                onBackdrop: { backdrop, color in
                    onFocusArt(backdrop, color)
                },
                onAnswer: { answer, page in
                    Task { await runAnswer(answer, for: tile, page: page) }
                }
            )
            .environment(\.toastCenter, toast)
            .navigationTransition(.zoom(sourceID: tile.seriesId, in: posterZoom))
        }
    }

    // MARK: Picks bar

    @ViewBuilder
    private var picksBar: some View {
        if !pickedTiles.isEmpty {
            VStack(spacing: Spacing.s8) {
                picksPill
                picksChips(alignment: .center)
            }
        }
    }

    @ViewBuilder
    private var picksPill: some View {
        let items = pickedTiles
        if !items.isEmpty {
            let pillTitle = part == .watching
                ? Welcome.fill(welcome.watching.picked, ["n": String(items.count)])
                : Welcome.fill(welcome.watched.seen, ["n": String(items.count)])

            let posterTiles = Array(
                items.filter { !($0.poster ?? "").isEmpty }.prefix(3)
            )

            Button {
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.22)) {
                    picksExpanded.toggle()
                }
            } label: {
                HStack(spacing: Spacing.s8) {
                    if !posterTiles.isEmpty {
                        // Prototype `.pfaces`: up to 3 overlapping mini posters,
                        // inset comfortably clear of the 40 pt capsule's curve.
                        HStack(spacing: -6) {
                            ForEach(posterTiles) { tile in
                                Picture(tile.poster ?? "", .poster, radius: 4)
                                    .frame(width: 16, height: 24)
                                    .clipShape(.rect(cornerRadius: 4))
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 4)
                                            .strokeBorder(Color(.ground), lineWidth: 1.5)
                                    }
                            }
                        }
                    }
                    Text(verbatim: pillTitle)
                        .kitFont(.bodySm, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                    GlyphIcon(glyph: .chevronDown15, size: 13)
                        .foregroundStyle(.white.opacity(0.6))
                        .rotationEffect(.degrees(picksExpanded ? 180 : 0))
                }
                .padding(.leading, posterTiles.isEmpty ? 14 : 10)
                .padding(.trailing, 14)
                .frame(height: 40)
                .background(.white.opacity(picksExpanded ? 0.12 : 0.06), in: .capsule)
                .overlay {
                    Capsule().strokeBorder(.white.opacity(0.12), lineWidth: 1)
                }
            }
            .buttonStyle(.plain)
            .accessibilityHint(Text(picksExpanded ? "Collapse picks" : "Expand picks"))
        }
    }

    @ViewBuilder
    private func picksChips(alignment: HorizontalAlignment) -> some View {
        let items = pickedTiles
        if picksExpanded, !items.isEmpty {
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8, alignment: alignment) {
                ForEach(items) { tile in
                    let hasPoster = !(tile.poster ?? "").isEmpty
                    HStack(spacing: Spacing.s6) {
                        if hasPoster {
                            Picture(tile.poster ?? "", .poster, radius: 4)
                                .frame(width: 15, height: 22)
                                .clipShape(.rect(cornerRadius: 4))
                                .accessibilityHidden(true)
                        }
                        Button {
                            focusedTile = tile
                        } label: {
                            HStack(spacing: Spacing.s4) {
                                Text(verbatim: tile.title)
                                    .kitFont(.caption, weight: .medium)
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                                if let label = (session.state(tile.seriesId) ?? tile.state)?.label {
                                    Text(verbatim: label)
                                        .kitFont(.caption)
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(1)
                                }
                            }
                        }
                        .buttonStyle(.plain)

                        Button {
                            Task { await removeTile(tile) }
                        } label: {
                            GlyphIcon(glyph: .close16, size: 12)
                                .foregroundStyle(.white.opacity(0.7))
                                .frame(width: 24, height: 24)
                                .contentShape(.rect)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(Text(verbatim: "Remove \(tile.title)"))
                    }
                    .padding(.leading, hasPoster ? 6 : Spacing.s12)
                    .padding(.trailing, Spacing.s4)
                    .frame(height: 32)
                    .background(.white.opacity(0.1), in: .capsule)
                }
            }
            .frame(maxWidth: .infinity)
            .transition(
                reduceMotion
                    ? .opacity
                    : .opacity.combined(with: .scale(scale: 0.96, anchor: .top))
            )
        }
    }

    private var pickedTiles: [WelcomeTile] {
        if part == .watching {
            return session.watchingTiles
        }
        return session.answered.compactMap { id in
            guard let tile = session.tile(id), let state = tile.state else { return nil }
            let counted = state.isSeen || session.answeredStep(id) == .watched
            return counted ? tile : nil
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
                    Text(verbatim: "Searching…")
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
                        Text(verbatim: "\(items.count) \(items.count == 1 ? "result" : "results")")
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
                posterGrid(grid.tiles, loadingMore: grid.loading && !grid.tiles.isEmpty)
                if grid.nextPage != nil {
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

    private func posterGrid(_ tiles: [WelcomeTile], loadingMore: Bool = false) -> some View {
        LazyVGrid(columns: posterColumns, spacing: pose.gutter) {
            ForEach(tiles) { tile in
                let liveState = session.state(tile.seriesId) ?? tile.state
                WelcomePosterTile(
                    tile: tile,
                    state: liveState,
                    mode: part,
                    heldOnWatching: part == .watched && session.isWatching(tile.seriesId),
                    zoom: posterZoom,
                    onTap: { handleTap(tile) },
                    onSeasons: { focusedTile = tile }
                )
            }
            if loadingMore {
                ForEach(0..<12, id: \.self) { index in
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        Ghost(shape: RoundedRectangle(cornerRadius: 10))
                            .aspectRatio(2 / 3, contentMode: .fit)
                        GhostLine(.caption, width: .fraction(0.75))
                    }
                    .ghostPulse()
                    .id("more-ghost-\(index)")
                    .accessibilityHidden(true)
                }
            }
        }
    }

    private var ghostGrid: some View {
        LazyVGrid(columns: posterColumns, spacing: pose.gutter) {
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
        let count = switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 5
        }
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
        if part == .watching || tile.premiere != nil || session.isWatching(tile.seriesId) {
            focusedTile = tile
            return
        }
        let current = session.state(tile.seriesId) ?? tile.state
        let alreadySeen = current?.isSeen == true
        let answer: WelcomeAnswer = alreadySeen ? .remove : .seenAll
        Task {
            let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
            await runAnswer(answer, for: tile, page: page)
            if session.lastTapped == tile.seriesId,
               let series = page.series,
               !series.art.backdrop.isEmpty {
                onFocusArt(series.art.backdrop, series.art.backdropColor)
            }
        }
    }

    private func removeTile(_ tile: WelcomeTile) async {
        let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
        await runAnswer(.remove, for: tile, page: page)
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
                    toast?.show(
                        message,
                        undoLabel: String(localized: .undo),
                        undo: {
                            await session.undo(result, page: page, in: currentPart, model: currentModel)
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
