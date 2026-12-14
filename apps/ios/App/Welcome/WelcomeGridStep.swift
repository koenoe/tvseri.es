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
                    if pose == .closed {
                        VStack(spacing: Spacing.s12) {
                            tabs
                            picksBar
                        }
                    } else {
                        VStack(spacing: Spacing.s12) {
                            HStack(spacing: Spacing.s12) {
                                tabs
                                picksPill
                            }
                            picksChips
                        }
                    }
                } else {
                    picksBar
                }

                gridContent
            }
            .padding(.horizontal, pose == .closed ? Spacing.s24 : Spacing.page)
            .padding(.top, pose == .closed ? 88 : 52)
            .padding(.bottom, 96)
            .frame(maxWidth: pose == .wide ? 960 : 720)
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
                currentState: session.state(tile.seriesId) ?? tile.state,
                welcome: welcome,
                onBackdrop: { backdrop, color in
                    onFocusArt(backdrop, color)
                },
                onAnswer: { answer, page in
                    await runAnswer(answer, for: tile, page: page)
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
                picksChips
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

            let posters = items.compactMap { tile -> String? in
                guard let poster = tile.poster, !poster.isEmpty else { return nil }
                return poster
            }.prefix(3)

            Button {
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.22)) {
                    picksExpanded.toggle()
                }
            } label: {
                HStack(spacing: Spacing.s8) {
                    if !posters.isEmpty {
                        // Prototype `.pfaces`: up to 3 overlapping mini posters.
                        HStack(spacing: -8) {
                            ForEach(Array(posters.enumerated()), id: \.offset) { _, poster in
                                Picture(poster, .poster, radius: 5)
                                    .frame(width: 20, height: 30)
                                    .clipShape(.rect(cornerRadius: 5))
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 5)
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
                .padding(.leading, posters.isEmpty ? 14 : 6)
                .padding(.trailing, 14)
                .frame(height: 40)
                .background(.white.opacity(picksExpanded ? 0.12 : 0.06), in: .capsule)
                .overlay {
                    Capsule().strokeBorder(.white.opacity(0.12), lineWidth: 1)
                }
            }
            .buttonStyle(.plain)
        }
    }

    @ViewBuilder
    private var picksChips: some View {
        let items = pickedTiles
        if picksExpanded, !items.isEmpty {
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8, alignment: .center) {
                ForEach(items) { tile in
                    HStack(spacing: Spacing.s6) {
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
                    .padding(.leading, Spacing.s12)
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
                ghostGrid
            case .results(_, let items):
                if items.isEmpty {
                    emptyMessage(
                        title: Welcome.fill(welcome.grid.noResults, ["q": trimmed]),
                        body: welcome.grid.noResultsBody
                    )
                } else {
                    posterGrid(items)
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
                posterGrid(grid.tiles)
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

    private func posterGrid(_ tiles: [WelcomeTile]) -> some View {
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
        if part == .watching {
            focusedTile = tile
            return
        }
        if session.isWatching(tile.seriesId) {
            focusedTile = tile
            return
        }
        let current = session.state(tile.seriesId) ?? tile.state
        let alreadySeen = current?.isSeen == true
        let answer: WelcomeAnswer = alreadySeen ? .remove : .seenAll
        Task {
            let page = SeriesPage(id: tile.seriesId, region: currentRegion, model: model)
            await runAnswer(answer, for: tile, page: page)
            if let series = page.series, !series.art.backdrop.isEmpty {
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

/// One poster in the Watching or Watched grid, matching prototype `watchTile` /
/// `seenTile` and web `WelcomeTile`: any answered poster dims (`brightness(.35)
/// saturate(.5)`) with a centred white check disc + answer label so labels
/// never clash with poster art.
private struct WelcomePosterTile: View {
    let tile: WelcomeTile
    let state: WelcomeState?
    let mode: SetupPart
    let heldOnWatching: Bool
    let zoom: Namespace.ID
    let onTap: () -> Void
    let onSeasons: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var answered: Bool {
        state != nil
    }

    private var answerLabel: String {
        guard let state else { return "" }
        if heldOnWatching {
            return "On Watching · \(state.label)"
        }
        return state.label
    }

    var body: some View {
        let corner: CGFloat = 10
        let shape = RoundedRectangle(cornerRadius: corner)

        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s8 : 10) {
            Button(action: onTap) {
                Picture(tile.poster ?? "", .poster, radius: corner, title: answered ? "" : tile.title)
                    .saturation(answered ? 0.5 : 1)
                    .overlay {
                        if answered {
                            shape.fill(.black.opacity(0.62))
                                .transition(.opacity)
                        }
                    }
                    .overlay {
                        if answered {
                            VStack(spacing: Spacing.s6) {
                                ZStack {
                                    Circle().fill(Color.white)
                                    GlyphIcon(glyph: .check13, size: 13)
                                        .foregroundStyle(Color(.ink))
                                }
                                .frame(width: 28, height: 28)

                                Text(verbatim: answerLabel)
                                    .kitFont(.caption, weight: .semibold)
                                    .foregroundStyle(.white)
                                    .multilineTextAlignment(.center)
                                    .lineLimit(2)
                                    .minimumScaleFactor(0.85)
                                    .padding(.horizontal, Spacing.s6)
                            }
                            .transition(.opacity.combined(with: .scale(scale: 0.92)))
                        }
                    }
                    .overlay(alignment: .topLeading) {
                        if !answered, let premiere = tile.premiere, !premiere.isEmpty {
                            HStack(spacing: Spacing.s4) {
                                GlyphIcon(glyph: .calendar13, size: 11)
                                    .foregroundStyle(.white.opacity(0.85))
                                Text(verbatim: premiere)
                                    .kitFont(.caption, weight: .medium)
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                            }
                            .padding(.horizontal, Spacing.s8)
                            .frame(height: 22)
                            .background(.ultraThinMaterial, in: .capsule)
                            .background(Color(.ink).opacity(0.55), in: .capsule)
                            .padding(Spacing.s6)
                        }
                    }
                    .overlay(alignment: .bottomTrailing) {
                        if !answered && mode == .watched && !heldOnWatching {
                            ZStack {
                                Circle()
                                    .fill(Color(red: 15 / 255, green: 20 / 255, blue: 20 / 255).opacity(0.55))
                                    .overlay(Circle().strokeBorder(.white.opacity(0.22), lineWidth: 1.5))
                                GlyphIcon(glyph: .eye13, size: 13)
                                    .foregroundStyle(.white.opacity(0.9))
                            }
                            .frame(width: 28, height: 28)
                            .padding(Spacing.s6)
                            .accessibilityHidden(true)
                        }
                    }
                    .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: answerLabel)
            }
            .buttonStyle(TileButton())
            .matchedTransitionSource(id: tile.seriesId, in: zoom)
            .overlay(alignment: .topTrailing) {
                if mode == .watched && !heldOnWatching && tile.premiere == nil {
                    Button(action: onSeasons) {
                        ZStack {
                            Circle()
                                .fill(Color(red: 15 / 255, green: 20 / 255, blue: 20 / 255).opacity(0.72))
                                .overlay(Circle().strokeBorder(.white.opacity(0.22), lineWidth: 1))
                            GlyphIcon(glyph: .season13, size: 12)
                                .foregroundStyle(.white)
                        }
                        .frame(width: 28, height: 28)
                        .padding(Spacing.s6)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(verbatim: "\(tile.title): seen up to a season"))
                }
            }

            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: tile.title)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if let subline = tile.subline, !subline.isEmpty {
                    Text(verbatim: subline)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
        }
    }
}
