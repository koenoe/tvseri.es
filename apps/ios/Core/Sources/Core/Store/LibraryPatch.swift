import Foundation

/// What the store knows of a series' shelves: all of them once the server
/// placed it (`LibraryOn`), or only what a pending write decides (a nil
/// field is unknown here: the lane's own answer stands).
public struct LibraryPatch: Sendable, Equatable {
    public var watchlist: Bool?
    public var favourite: Bool?
    /// In progress and not stopped.
    public var watching: Bool?
    /// Caught up (over or still running).
    public var finished: Bool?
    /// Caught up with a series still running; nil while a write not answered
    /// yet caught it up: only the server knows whether more will come.
    public var upToDate: Bool?
    public var stopped: Bool?
    public var snoozed: Bool?

    public init(
        watchlist: Bool? = nil,
        favourite: Bool? = nil,
        watching: Bool? = nil,
        finished: Bool? = nil,
        upToDate: Bool? = nil,
        stopped: Bool? = nil,
        snoozed: Bool? = nil
    ) {
        self.watchlist = watchlist
        self.favourite = favourite
        self.watching = watching
        self.finished = finished
        self.upToDate = upToDate
        self.stopped = stopped
        self.snoozed = snoozed
    }

    public init(_ on: LibraryOn) {
        self.init(
            watchlist: on.watchlist,
            favourite: on.favourite,
            watching: on.watching,
            finished: on.finished || on.upToDate,
            upToDate: on.upToDate,
            stopped: on.stopped,
            snoozed: on.snoozed
        )
    }

    /// Started: in progress, caught up or stopped.
    public var started: Bool? {
        if watching == true || finished == true || stopped == true { return true }
        if watching == false, finished == false, stopped == false { return false }
        return nil
    }

    /// The shelves with a pending write drawn on them, by the API's rule
    /// (`placementOf`): `me` is the series with the write drawn, when known.
    public func applying(_ command: SeriesMarkCommand, me: SeriesMe?) -> LibraryPatch {
        var next = self
        switch command {
        case let .setInList(list, value):
            switch list {
            case .watchlist: next.watchlist = value
            case .favorites: next.favourite = value
            }
        case .markEpisodes, .markNext, .markScope:
            next.watchlist = false
            if case .markScope(nil, _) = command {
                next.finished = true
            } else if let me {
                next.finished = me.allWatched
            }
            // A new watch ends a stop (the API keeps watching).
            next.stopped = false
            next.watching = next.finished != true
        case let .unmarkScope(seasonNumber):
            next.finished = false
            if seasonNumber == nil {
                next.watching = false
            } else if let me {
                next.watching = me.started && next.stopped != true
            }
        case .unmarkEpisodes:
            next.finished = false
            if let me {
                next.watching = me.started && next.stopped != true
            }
        case let .prefs(patch):
            switch patch.paused {
            case .some("stop"):
                next.stopped = true
                next.snoozed = false
                next.watching = false
            case .some("snooze"):
                next.snoozed = true
            case .some, .null:
                next.stopped = false
                next.snoozed = false
                if let me { next.watching = me.started && !me.allWatched }
            case .unchanged:
                break
            }
            // A skip can leave nothing open, an unskip opens an episode.
            if let me, !(patch.skip ?? []).isEmpty || !(patch.unskip ?? []).isEmpty {
                next.finished = me.allWatched
                next.watching = me.started && !me.allWatched && next.stopped != true
            }
        case .stopAt:
            next.watchlist = false
            next.finished = false
            next.stopped = true
            next.snoozed = false
            next.watching = false
        }
        if next.finished != true {
            next.upToDate = next.finished
        } else if finished != true {
            next.upToDate = nil
        }
        return next
    }
}
