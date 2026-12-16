import Foundation

extension SeriesMutations {
    /// Optimistically patches `SeriesMe` (lists, counts, flags, remote latches, prefs).
    public static func apply(
        _ command: SeriesMarkCommand,
        to me: inout SeriesMe,
        newWatchedCount: Int? = nil
    ) {
        switch command {
        case let .setInList(list, value):
            switch list {
            case .favorites: me.lists.favourite = value
            case .watchlist: me.lists.watchlist = value
            }

        case let .markEpisodes(items):
            guard !items.isEmpty else { return }
            let delta = newWatchedCount ?? items.count
            let nextWatched = me.watchedCount + delta
            me.watchedCount = me.airedCount > 0 ? min(me.airedCount, nextWatched) : nextWatched
            me.started = true
            me.lists.watchlist = false
            me.askFirstTracking = false
            if me.airedCount > 0 && me.watchedCount >= me.airedCount {
                me.allWatched = true
            }
            syncOptimisticProgress(&me)

        case let .unmarkEpisodes(refs):
            guard !refs.isEmpty else { return }
            me.watchedCount = max(0, me.watchedCount - refs.count)
            me.allWatched = false
            syncOptimisticProgress(&me)

        case let .markScope(seasonNumber, _):
            me.started = true
            me.lists.watchlist = false
            me.askFirstTracking = false
            if seasonNumber == nil {
                me.allWatched = true
                if me.airedCount > 0 { me.watchedCount = me.airedCount }
                syncOptimisticProgress(&me)
            }

        case let .unmarkScope(seasonNumber):
            me.allWatched = false
            if seasonNumber == nil {
                me.watchedCount = 0
                me.started = false
                syncOptimisticProgress(&me)
            }

        case .markNext:
            let nextWatched = me.watchedCount + 1
            me.watchedCount = me.airedCount > 0 ? min(me.airedCount, nextWatched) : nextWatched
            me.started = true
            me.lists.watchlist = false
            me.askFirstTracking = false
            if me.airedCount > 0 && me.watchedCount >= me.airedCount {
                me.allWatched = true
            }
            syncOptimisticProgress(&me)

        case .stopAt:
            // Its counts are the server's to say (`isGuessedLocally`).
            me.started = true
            me.lists.watchlist = false
            me.askFirstTracking = false
            me.allWatched = false
            apply(.prefs(.init(paused: .some("stop"))), to: &me)

        case let .prefs(patch):
            if patch.firstTrackingAnswered != nil {
                me.askFirstTracking = false
            }
            if let never = patch.neverAskBefore {
                me.neverAskBefore = never
            }
            let pausedState: String? = switch patch.paused {
            case .unchanged: nil
            case .null: ""
            case let .some(value): value
            }
            if let pausedState {
                let snoozed = pausedState == "snooze"
                let stopped = pausedState == "stop"
                me.remote.snooze.latched = snoozed
                me.remote.snooze.label = snoozed ? "Back to watching" : "Snooze"
                me.remote.snooze.snoozedUntil = snoozed
                    ? Int64((Date.now.timeIntervalSince1970 + 90 * 86_400) * 1000)
                    : nil
                me.remote.stop.latched = stopped
                me.remote.stop.label = stopped ? "Watching again" : "Stopped watching"
                if snoozed || stopped {
                    me.remote.wait?.latched = false
                    me.remote.wait?.label = "Wait to binge"
                }
            }
            switch patch.waitSeason {
            case .some:
                me.remote.wait?.latched = true
                me.remote.wait?.label = "Waiting to binge"
            case .null:
                me.remote.wait?.latched = false
                me.remote.wait?.label = "Wait to binge"
            case .unchanged:
                break
            }
        }
    }

    static func syncOptimisticProgress(_ me: inout SeriesMe) {
        guard me.airedCount > 0 else { return }
        let ratio = min(1, max(0, Double(me.watchedCount) / Double(me.airedCount)))
        me.progress.share = ratio * 100
        me.progress.percent = "\(Int((ratio * 100).rounded()))%"
        let openCount = max(0, me.airedCount - me.watchedCount)
        var runs: [SeriesMe.Run] = []
        if me.watchedCount > 0 { runs.append(SeriesMe.Run(count: me.watchedCount, state: .watched)) }
        if openCount > 0 { runs.append(SeriesMe.Run(count: openCount, state: .open)) }
        if !runs.isEmpty { me.progress.runs = runs }
        if let idx = me.progress.facts.firstIndex(where: { $0.kind == .watched || $0.kind == .count }) {
            me.progress.facts[idx].text = "\(me.watchedCount) of \(me.airedCount) watched"
            me.progress.facts[idx].short = "\(me.watchedCount)/\(me.airedCount)"
        }
    }
}
