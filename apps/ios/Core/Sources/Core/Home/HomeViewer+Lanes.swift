import Foundation

/// Home's lanes with the store's writes drawn on `/home/me`.
extension HomeViewer {

    /// `/home/me` with the store's writes drawn: a Continue watching card
    /// follows its series' Up next and pending marks, and leaves the lane
    /// when they take it out.
    public var homeMe: HomeMe? {
        guard var me = answer, let store, let lane = me.continueWatching else { return answer }
        var items: [HomeMe.ContinueItem] = []
        for card in lane.items {
            if let drawn = Self.continueCard(card, entry: store.entry(card.seriesId)) {
                items.append(drawn)
            }
        }
        guard items != lane.items else { return answer }
        me.continueWatching = items.isEmpty
            ? nil
            : HomeMe.ContinueWatching(count: max(0, lane.count - (lane.items.count - items.count)), items: items)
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
        case let .item(upNext, facts): drawn = SeriesMutations.placing(upNext, facts: facts, on: card)
        }
        for command in entry.pendingCommands {
            drawn = drawn.flatMap { SeriesMutations.applying(command, to: $0) }
        }
        return drawn
    }

    public var watchlistIds: Set<Int> { drawn(base.watchlist) { $0.watchlist } }
    public var watchedIds: Set<Int> { drawn(base.watched) { $0.finished } }
    public var inProgressIds: Set<Int> { drawn(base.inProgress) { $0.watching } }
    public var startedIds: Set<Int> { drawn(base.started) { $0.started } }
    public var hiddenIds: Set<Int> { drawn(base.hidden) { $0.tracked } }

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
