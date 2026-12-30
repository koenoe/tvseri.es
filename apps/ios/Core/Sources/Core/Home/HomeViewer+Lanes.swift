import Foundation

/// Home's lanes with the store's writes drawn on `/home/me`.
extension HomeViewer {

    /// `/home/me` with the store's writes drawn: a Continue watching card
    /// follows its series' Up next and pending marks, and leaves the lane
    /// when they take it out. A first sync's strip closed here is gone.
    public var homeMe: HomeMe? {
        guard var me = answer else { return nil }
        if let closedStrip, me.syncStrip == closedStrip { me.syncStrip = nil }
        guard let store, let lane = me.continueWatching else { return me }
        var items: [HomeMe.ContinueItem] = []
        for card in lane.items {
            if let drawn = Self.continueCard(card, entry: store.entry(card.seriesId)) {
                items.append(drawn)
            }
        }
        guard items != lane.items else { return me }
        me.continueWatching = lane.keeping(items)
        return me
    }

    /// One card as the store draws it: placed by the server's Up next when
    /// that is newer than the answer (an older one the store forgot), then
    /// the pending writes.
    static func continueCard(_ card: HomeMe.ContinueItem, entry: SeriesEntry?) -> HomeMe.ContinueItem? {
        guard let entry else { return card }
        var drawn: HomeMe.ContinueItem? = card
        switch entry.upNext {
        case .unknown: break
        case .none: drawn = nil
        case let .item(upNext, facts, service): drawn = SeriesMutations.placing(upNext, facts: facts, service: service, on: card)
        }
        for command in entry.pendingCommands {
            drawn = drawn.flatMap { SeriesMutations.applying(command, to: $0) }
        }
        return drawn
    }

    public var watchlistIds: Set<Int> { drawn(baseWatchlist) { $0.watchlist } }
    public var watchedIds: Set<Int> { drawn(baseWatched) { $0.finished } }
    public var inProgressIds: Set<Int> { drawn(baseInProgress) { $0.watching } }
    public var startedIds: Set<Int> { drawn(baseStarted) { $0.started } }

    // One series' own question (a control's, a mark's): what the set above
    // it answers, without copying the set or reading every placed series.
    public func isOnWatchlist(_ id: Int) -> Bool { isIn(baseWatchlist, id) { $0.watchlist } }
    func isWatched(_ id: Int) -> Bool { isIn(baseWatched, id) { $0.finished } }
    func isInProgress(_ id: Int) -> Bool { isIn(baseInProgress, id) { $0.watching } }
    func isStarted(_ id: Int) -> Bool { isIn(baseStarted, id) { $0.started } }

    /// It reads `placed`, as the sets do, so a placing still redraws it.
    private func isIn(_ base: Set<Int>, _ id: Int, _ shelf: (LibraryPatch) -> Bool?) -> Bool {
        guard let store, let library = store.library(of: id), let on = shelf(library) else {
            return base.contains(id)
        }
        return on
    }

    /// `ids` with each series the store placed since the answer in or out,
    /// by the shelf `shelf` reads (nil: unknown, the answer's stands).
    private func drawn(_ ids: Set<Int>, _ shelf: (LibraryPatch) -> Bool?) -> Set<Int> {
        guard let store else { return ids }
        var drawn = ids
        for id in store.placed {
            guard let library = store.library(of: id), let on = shelf(library) else { continue }
            if on { drawn.insert(id) } else { drawn.remove(id) }
        }
        return drawn
    }
}
