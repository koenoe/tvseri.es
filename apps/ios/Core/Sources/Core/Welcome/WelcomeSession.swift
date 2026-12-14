import Foundation
import Observation

/// One run of the welcome: its words, where it stands, the grids' pages and
/// what the member picked on the way. The views draw it and send the marks
/// through the series store; the session reads the tiles' states again
/// after each (`refreshStates`), so every tile shows the server's words.
@MainActor
@Observable
public final class WelcomeSession {
    /// One list's tiles, page after page (Show more adds the next twelve).
    public struct Grid: Equatable, Sendable {
        public var tiles: [WelcomeTile] = []
        public var nextPage: Int?
        public var loading = false
        public var failed = false

        public init(tiles: [WelcomeTile] = [], nextPage: Int? = nil) {
            self.tiles = tiles
            self.nextPage = nextPage
        }
    }

    /// A search's state for the grid it filters.
    public enum Search: Equatable, Sendable {
        case idle
        case searching(String)
        case results(String, [WelcomeTile])
        case failed(String)
    }

    public private(set) var welcome: Welcome?
    public private(set) var failed = false
    public var flow: WelcomeFlow
    /// Today's top series: the region's, then the member's services' once
    /// they pick some.
    public private(set) var top: WelcomeTop?
    public private(set) var grids: [WelcomeList: Grid] = [:]
    public private(set) var search: [SetupPart: Search] = [:]
    /// The watched step's tab.
    public var watchedList: WelcomeList = .topRated
    /// Every series answered on the way, in the order answered, and the
    /// step it was answered in: the steps' counts and the Watching chips
    /// follow each one's state from the server.
    public private(set) var answered: [Int] = []
    @ObservationIgnored private var answeredIn: [Int: SetupPart] = [:]
    /// The series last tapped: the ground's art follows it.
    public var lastTapped: Int?

    @ObservationIgnored private var tilesByID: [Int: WelcomeTile] = [:]
    @ObservationIgnored private let start: SetupPart?

    public init(at part: SetupPart? = nil) {
        start = part
        flow = WelcomeFlow(steps: [], at: part)
    }

    /// A session on a known answer (previews, tests, demo).
    public init(welcome: Welcome, at part: SetupPart? = nil) {
        start = part
        flow = WelcomeFlow(steps: welcome.steps, at: part)
        self.welcome = welcome
        top = welcome.top
    }

    // MARK: Reading

    /// The words and the watching step's first page, side by side.
    public func load(model: AppModel) async {
        failed = false
        async let words = try? model.load(.welcome)
        async let first: Void = loadPage(.watching, model: model)
        guard let answer = await words else {
            _ = await first
            if welcome == nil { failed = true }
            return
        }
        if welcome == nil {
            flow = WelcomeFlow(steps: answer.steps, at: start)
        }
        welcome = answer
        if top == nil { top = answer.top }
        if let list = answer.watched.tabs.first?.list, grids[watchedList] == nil {
            watchedList = list
        }
        _ = await first
    }

    public func grid(_ list: WelcomeList) -> Grid {
        grids[list] ?? Grid()
    }

    /// The list's first page if it has none yet, or its next (Show more).
    public func loadPage(_ list: WelcomeList, model: AppModel) async {
        var grid = grids[list] ?? Grid()
        guard !grid.loading else { return }
        let page = grid.tiles.isEmpty ? 1 : grid.nextPage
        guard let page else { return }
        grid.loading = true
        grid.failed = false
        grids[list] = grid
        do throws(LoadError) {
            let answer = try await model.load(.welcomeSuggestions(list, page: page))
            receive(answer, list: list, page: page)
        } catch {
            grids[list]?.loading = false
            grids[list]?.failed = !error.isCancellation
        }
    }

    /// Takes one page: later pages follow the ones before, a tile already
    /// shown keeps its place.
    public func receive(_ answer: WelcomeSuggestions, list: WelcomeList, page: Int) {
        var grid = grids[list] ?? Grid()
        let base = page == 1 ? [] : grid.tiles
        let known = Set(base.map(\.seriesId))
        grid.tiles = base + answer.items.filter { !known.contains($0.seriesId) }
        grid.nextPage = answer.nextPage
        grid.loading = false
        grid.failed = false
        grids[list] = grid
        if page == 1, let top = answer.top { self.top = top }
        remember(answer.items)
    }

    /// Searches every series for `part`'s grid; an empty query shows the
    /// grid again.
    public func search(_ query: String, for part: SetupPart, model: AppModel) async {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else {
            search[part] = .idle
            return
        }
        search[part] = .searching(q)
        do throws(LoadError) {
            let answer = try await model.load(.welcomeSearch(q))
            guard search[part] == .searching(q) else { return }
            remember(answer.items)
            search[part] = .results(q, answer.items)
        } catch {
            guard search[part] == .searching(q), !error.isCancellation else { return }
            search[part] = .failed(q)
        }
    }

    public func searchState(_ part: SetupPart) -> Search {
        search[part] ?? .idle
    }

    /// The member picked services: the watching grid (their catalogues
    /// first), Today's top and the watched step's tabs (On your services
    /// once one is picked) follow them.
    public func servicesChanged(model: AppModel) async {
        grids[.onYourServices] = nil
        async let words = try? model.load(.welcome, joining: false)
        async let first = try? model.load(.welcomeSuggestions(.watching), joining: false)
        if let answer = await first {
            receive(answer, list: .watching, page: 1)
        }
        if let answer = await words {
            welcome = answer
        }
    }

    // MARK: Picks

    public func tile(_ id: Int) -> WelcomeTile? {
        tilesByID[id]
    }

    public func state(_ id: Int) -> WelcomeState? {
        tilesByID[id]?.state
    }

    /// The step's button counts (the web's `isWatchingState` and
    /// `isSeenState`): the watching step the series answered there that are
    /// on Watching, Up to date or the Watchlist; the watched step every
    /// series seen all of (Finished, or Up to date) wherever it was
    /// answered, and the season stops made there.
    public func count(_ part: SetupPart) -> Int {
        switch part {
        case .watching: watchingTiles.count
        case .watched:
            answered.count { id in
                guard let state = tilesByID[id]?.state else { return false }
                return state.isSeen || answeredIn[id] == .watched
            }
        default: 0
        }
    }

    /// Where `id` was answered, nil when it isn't picked.
    public func answeredStep(_ id: Int) -> SetupPart? {
        answeredIn[id]
    }

    /// The watching step's picks, in the order answered: the Watching chips.
    public var watchingTiles: [WelcomeTile] {
        answered.compactMap { id in
            guard answeredIn[id] == .watching, let tile = tilesByID[id], let kind = tile.state?.kind else { return nil }
            return kind == .finished ? nil : tile
        }
    }

    /// Whether `id` is on Watching or the Watchlist from the watching step:
    /// the watched step shows it with its state and doesn't offer it again.
    public func isWatching(_ id: Int) -> Bool {
        guard answeredIn[id] == .watching, let kind = tilesByID[id]?.state?.kind else { return false }
        return kind == .watching || kind == .watchlist
    }

    /// Reads the states of `ids` again after a mark, answered in `part`.
    public func refreshStates(_ ids: [Int], in part: SetupPart, model: AppModel) async {
        guard !ids.isEmpty, let answer = try? await model.load(.welcomeStates(ids), joining: false) else { return }
        for entry in answer.states {
            apply(entry.state, to: entry.seriesId, in: part)
        }
    }

    /// One tile's state, as the states read gives it, answered in `part`.
    /// A series taken back (no state) leaves the picks.
    public func apply(_ state: WelcomeState?, to id: Int, in part: SetupPart) {
        update(id) { $0.state = state }
        if state == nil {
            answered.removeAll { $0 == id }
            answeredIn[id] = nil
        } else if !answered.contains(id) {
            answered.append(id)
            answeredIn[id] = part
        }
    }

    // MARK: Private

    private func remember(_ tiles: [WelcomeTile]) {
        for tile in tiles {
            let previous = tilesByID[tile.seriesId]
            tilesByID[tile.seriesId] = tile
            // A state a page brings is an earlier run's (or the web's):
            // seen counts as watched, anything else as watching.
            if previous == nil, let state = tile.state, !answered.contains(tile.seriesId) {
                answered.append(tile.seriesId)
                answeredIn[tile.seriesId] = state.isSeen ? .watched : .watching
            }
        }
    }

    private func update(_ id: Int, _ change: (inout WelcomeTile) -> Void) {
        if var tile = tilesByID[id] {
            change(&tile)
            tilesByID[id] = tile
        }
        for list in grids.keys {
            guard let index = grids[list]?.tiles.firstIndex(where: { $0.seriesId == id }) else { continue }
            change(&grids[list]!.tiles[index])
        }
        for (part, state) in search {
            guard case let .results(q, tiles) = state, let index = tiles.firstIndex(where: { $0.seriesId == id }) else { continue }
            var copy = tiles
            change(&copy[index])
            search[part] = .results(q, copy)
        }
    }
}

// MARK: Answers

extension WelcomeSession {
    /// Writes a card's answer for `page`'s series through the series store
    /// (undated, `SeriesHistory.welcomePlan`), then reads its tile's state
    /// again in `part`. Started, Seen it all, Watchlist and Remove show at
    /// once in the server's own words; the rest once the state is read.
    /// Nil when there was nothing to write or the history didn't load.
    @discardableResult
    public func answer(_ answer: WelcomeAnswer, page: SeriesPage, in part: SetupPart, model: AppModel) async -> SeriesStore.PressResult? {
        let id = page.id
        lastTapped = id
        guard let history = try? await page.loadHistory() else { return nil }
        let watchlisted = page.me?.lists.watchlist ?? (state(id)?.kind == .watchlist)
        guard let plan = history.welcomePlan(answer, watchlisted: watchlisted) else {
            await refreshStates([id], in: part, model: model)
            return nil
        }
        let before = state(id)
        if let shown = provisional(answer) { apply(shown, to: id, in: part) }
        var result = await page.press(plan)
        if let toast = result.toast {
            result.toast = Self.welcomeToast(toast)
        }
        switch result.outcome {
        case .saved, .savedUnread:
            await refreshStates([id], in: part, model: model)
        case .refused, .failed, .signedOut:
            apply(before, to: id, in: part)
        }
        return result
    }

    /// Welcome offers no watch-date picker, so drop the "· I don't remember
    /// when" suffix from undated mark toasts ("Marked up to S02E08").
    public static func welcomeToast(_ message: String) -> String {
        message
            .replacingOccurrences(of: " · I don’t remember when", with: "")
            .replacingOccurrences(of: " · I don't remember when", with: "")
    }

    /// Puts back what an answer wrote (the toast's Undo), then reads the
    /// tile's state again.
    public func undo(_ result: SeriesStore.PressResult, page: SeriesPage, in part: SetupPart, model: AppModel) async {
        guard !result.undo.isEmpty else { return }
        await page.undo(result.undo)
        await refreshStates([page.id], in: part, model: model)
    }

    /// The state an answer stands for while it saves, in the server's own
    /// words where it has them.
    private func provisional(_ answer: WelcomeAnswer) -> WelcomeState?? {
        guard let words = welcome?.watching.answers else { return nil }
        return switch answer {
        case .started: .some(WelcomeState(kind: .watching, label: words.started))
        case .seenAll: .some(WelcomeState(kind: .finished, label: words.seenAll))
        case .watchlist: .some(WelcomeState(kind: .watchlist, label: words.watchlist))
        case .remove: .some(nil)
        case .upTo, .season: nil
        }
    }
}
