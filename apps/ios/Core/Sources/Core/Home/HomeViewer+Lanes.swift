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
            if let drawn = Self.continueCard(card, entry: store.entry(card.seriesId), since: answeredSince) {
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
    /// that is newer than the answer, then the pending writes.
    static func continueCard(_ card: HomeMe.ContinueItem, entry: SeriesEntry?, since: UInt64) -> HomeMe.ContinueItem? {
        guard let entry else { return card }
        var drawn: HomeMe.ContinueItem? = card
        if entry.placedAt > since {
            switch entry.upNext {
            case .unknown: break
            case .none: drawn = nil
            case let .item(upNext): drawn = SeriesMutations.placing(upNext, on: card)
            }
        }
        for command in entry.pendingCommands {
            drawn = drawn.flatMap { SeriesMutations.applying(command, to: $0) }
        }
        return drawn
    }

    public var watchlistIds: Set<Int> { drawn(base.watchlist) { $0.watchlist } }
    /// Watched: the shelves, plus a Continue card a pending mark finishes
    /// (its last episode, nothing more aired), before any answer says so.
    public var watchedIds: Set<Int> {
        var ids = drawn(base.watched) { $0.finished }
        guard let store else { return ids }
        for card in answer?.continueWatching?.items ?? [] where !card.hasMoreAiredSeasons {
            let entry = store.entry(card.seriesId)
            guard entry.pendingCommands.contains(where: \.marksWatched),
                  entry.library?.finished != false,
                  Self.continueCard(card, entry: entry, since: answeredSince) == nil else { continue }
            ids.insert(card.seriesId)
        }
        return ids
    }
    public var inProgressIds: Set<Int> { drawn(base.inProgress) { $0.watching } }
    public var startedIds: Set<Int> { drawn(base.started) { $0.started } }
    public var hiddenIds: Set<Int> { drawn(base.hidden) { $0.tracked } }

    /// `ids` with each series the store placed since the answer in or out,
    /// by the shelf `shelf` reads (nil: unknown, the answer's stands).
    private func drawn(_ ids: Set<Int>, _ shelf: (LibraryPatch) -> Bool?) -> Set<Int> {
        guard let store else { return ids }
        var drawn = ids
        for id in store.placed {
            guard let library = store.library(of: id, since: answeredSince), let on = shelf(library) else { continue }
            if on { drawn.insert(id) } else { drawn.remove(id) }
        }
        return drawn
    }
}
