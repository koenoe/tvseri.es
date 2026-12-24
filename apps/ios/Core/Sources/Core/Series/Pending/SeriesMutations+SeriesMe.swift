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
            bumpWatched(&me, by: newWatchedCount ?? items.count)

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
            bumpWatched(&me, by: 1)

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
            // The line waits for the answer, which knows where it was skipped.
            if let skip = patch.skip, !skip.isEmpty {
                let open = me.progress.runs.reduce(0) { $1.state == .open ? $0 + $1.count : $0 }
                if me.watchedCount > 0, skip.count >= open { me.allWatched = true }
            }
            if patch.unskip?.isEmpty == false { me.allWatched = false }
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

    /// A mark of `delta` more episodes: counted up to the aired ones, the
    /// series started and off the Watchlist.
    private static func bumpWatched(_ me: inout SeriesMe, by delta: Int) {
        let nextWatched = me.watchedCount + delta
        me.watchedCount = me.airedCount > 0 ? min(me.airedCount, nextWatched) : nextWatched
        me.started = true
        me.lists.watchlist = false
        me.askFirstTracking = false
        let skipped = me.progress.runs.reduce(0) { $1.state == .skipped ? $0 + $1.count : $0 }
        if me.airedCount > 0 && me.watchedCount + skipped >= me.airedCount {
            me.allWatched = true
        }
        syncOptimisticProgress(&me)
    }

    /// Moves the line to `watchedCount`, as the server will answer it (the
    /// web's `progressLine`): the first open episodes turn watched, or the
    /// last watched ones open, while the skipped and the unaired keep their
    /// place and count as before.
    private static func syncOptimisticProgress(_ me: inout SeriesMe) {
        var states = me.progress.runs.flatMap { Array(repeating: $0.state, count: $0.count) }
        guard me.airedCount > 0, !states.isEmpty else { return }
        let skipped = states.count { $0 == .skipped }
        let watched = min(me.watchedCount, max(0, me.airedCount - skipped))
        let before = states.count { $0 == .watched }
        let (from, to): (SeriesMe.RunState, SeriesMe.RunState) = watched > before ? (.open, .watched) : (.watched, .open)
        let matching = states.indices.filter { states[$0] == from }
        let count = abs(watched - before)
        for index in watched > before ? matching.prefix(count) : matching.suffix(count) {
            states[index] = to
        }
        me.progress.runs = states.reduce(into: []) { runs, state in
            if runs.last?.state == state {
                runs[runs.count - 1].count += 1
            } else {
                runs.append(SeriesMe.Run(count: 1, state: state))
            }
        }
        let share = percentage(watched + skipped, of: states.count)
        me.progress.percent = "\(share)%"
        if let fact = me.progress.facts.firstIndex(where: { $0.kind == .watched || $0.kind == .count }) {
            me.progress.facts[fact].text = skipped > 0 ? "\(watched) watched" : "\(watched) of \(states.count) watched"
        }
    }

    /// The web's `toPercentage`: rounded down, but 1 once anything is done.
    private static func percentage(_ done: Int, of total: Int) -> Int {
        done <= 0 ? 0 : max(1, min(done, total) * 100 / total)
    }
}
