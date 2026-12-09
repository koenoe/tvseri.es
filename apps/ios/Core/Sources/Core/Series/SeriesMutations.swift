import Foundation

/// Canonical plan for a user-initiated series action: either a blocked toast
/// message (e.g. adding an already-started series to Watchlist) or the press
/// to run, as every other press runs (`MarkWriter.press`).
public enum SeriesActionPlan: Sendable, Equatable {
    case blocked(message: String)
    /// A nil `message` is a quiet toggle (no toast), matching web's Hero/Remote Favourites, Watchlist, and unlatch actions.
    case run(MarkPlan)

    static func run(command: SeriesMarkCommand, message: String?, undo: SeriesMarkCommand?) -> SeriesActionPlan {
        .run(MarkPlan(commands: [command], undo: undo.map { [$0] } ?? [], message: message))
    }
}

/// High-level user intents shared by `SeriesScreen`, `RemoteKeys`,
/// `SeriesContextMenu`, `EpisodeSheet`, and `WatchlistCapsule` so guards,
/// `PrefsPatch` shapes, undo commands, and wording live in one deep `Core` module.
/// Presses that change episodes plan from the episodes' states (`MarkPlan`,
/// `SeriesHistory.scopePlan`), so their Undo touches only what they changed.
public enum SeriesAction: Sendable, Equatable {
    case toggleFavourite(currentlyOn: Bool, quiet: Bool = true)
    case toggleWatchlist(currentlyOn: Bool, started: Bool, allWatched: Bool = false, quiet: Bool = true)
    /// "Mark whole series watched" on a series with nothing watched yet (the
    /// series context menu): Undo's unmark-scope removes exactly what it
    /// added, since nothing else was watched. A started series plans from its
    /// history instead (`SeriesHistory.scopePlan`).
    case markUnstartedSeries
    case markNext(nextEpisode: Episode.Ref?, nextMeta: String?)
    case toggleWaitToBinge(wait: SeriesMe.Remote.WaitKey, title: String = "")
    case toggleSnooze(latched: Bool, previousUntil: Int64?, wasWaitingSeason: Int? = nil, title: String = "", now: Date = .now)
    case toggleStop(latched: Bool, wasWaitingSeason: Int? = nil, title: String, meta: String = "")

    public func plan() -> SeriesActionPlan {
        switch self {
        case let .toggleFavourite(currentlyOn, quiet):
            let next = !currentlyOn
            return .run(
                command: .setInList(list: .favorites, value: next),
                message: quiet ? nil : (next ? "Added to favourites" : "Removed from favourites"),
                undo: .setInList(list: .favorites, value: currentlyOn)
            )

        case let .toggleWatchlist(currentlyOn, started, allWatched, quiet):
            if !currentlyOn && allWatched {
                return .blocked(message: "You’ve already seen this series")
            }
            if !currentlyOn && started {
                return .blocked(message: "You’ve already started this series")
            }
            let next = !currentlyOn
            return .run(
                command: .setInList(list: .watchlist, value: next),
                message: quiet ? nil : (next ? "Added to watchlist" : "Removed from watchlist"),
                undo: .setInList(list: .watchlist, value: currentlyOn)
            )

        case .markUnstartedSeries:
            return .run(
                command: .markScope(seasonNumber: nil, when: .now),
                message: MarkingCopy.markedMessage(what: MarkingCopy.wholeShow, when: "Just now"),
                undo: .unmarkScope(seasonNumber: nil)
            )

        case let .markNext(nextEpisode, nextMeta):
            let label = nextEpisode?.code ?? (nextMeta?.isEmpty == false ? nextMeta : nil)
            let message = label.map { "Marked \($0) watched" } ?? "Marked next episode watched"
            return .run(
                command: .markNext,
                message: message,
                undo: nextEpisode.map { .unmarkEpisodes([$0]) }
            )

        case let .toggleWaitToBinge(wait, title):
            let patch: SeriesMarkCommand.PrefsPatch = wait.latched
                ? .init(waitSeason: .null)
                : .init(waitSeason: .some(wait.seasonNumber))
            let undoPatch: SeriesMarkCommand.PrefsPatch = wait.latched
                ? .init(waitSeason: .some(wait.seasonNumber))
                : .init(waitSeason: .null)
            let latchMessage: String? = if wait.latched {
                nil
            } else if !title.isEmpty, !wait.meta.isEmpty {
                "\(title): waiting to binge · \(wait.meta)"
            } else if !title.isEmpty {
                "\(title): waiting to binge"
            } else {
                "Waiting to binge Season \(wait.seasonNumber)"
            }
            return .run(
                command: .prefs(patch),
                message: latchMessage,
                undo: .prefs(undoPatch)
            )

        case let .toggleSnooze(latched, _, wasWaitingSeason, title, now):
            let nextPaused = latched ? "keep" : "snooze"
            let undoPatch: SeriesMarkCommand.PrefsPatch = latched
                ? .init(paused: .some("snooze"))
                : .init(paused: .null, waitSeason: wasWaitingSeason.map { .some($0) } ?? .unchanged)
            let backDate = Date(timeIntervalSince1970: now.timeIntervalSince1970 + 90 * 86_400)
            let message: String? = if latched {
                nil
            } else if !title.isEmpty {
                MarkingCopy.snoozedMessage(title: title, until: backDate)
            } else {
                "Snoozed · back \(WatchDateCalendar.formatMonthDay(backDate))"
            }
            return .run(
                command: .prefs(.init(paused: .some(nextPaused))),
                message: message,
                undo: .prefs(undoPatch)
            )

        case let .toggleStop(latched, wasWaitingSeason, title, meta):
            let nextPaused = latched ? "keep" : "stop"
            let undoPatch: SeriesMarkCommand.PrefsPatch = latched
                ? .init(paused: .some("stop"))
                : .init(paused: .null, waitSeason: wasWaitingSeason.map { .some($0) } ?? .unchanged)
            let message: String?
            if latched {
                message = nil
            } else if meta.hasPrefix("Keeps your place at ") {
                let place = meta.replacingOccurrences(of: "Keeps your place at ", with: "")
                message = MarkingCopy.stoppedMessage(title: title, code: place)
            } else {
                message = MarkingCopy.stoppedMessage(title: title, code: nil)
            }
            return .run(
                command: .prefs(.init(paused: .some(nextPaused))),
                message: message,
                undo: .prefs(undoPatch)
            )
        }
    }
}

/// One pure optimistic reducer shared by `AppModel`, `SeriesPage`, `EpisodeSheet`,
/// and `HomeViewer` so every surface updates identically on frame 0.
public enum SeriesMutations {
    /// Optimistically builds the `EpisodeMark` + `WatchRecord` for one `MarkWhen`.
    public static func optimisticRecord(
        for when: MarkWhen,
        now: Date = .now
    ) -> (mark: EpisodeMark, record: WatchRecord) {
        let nowMs = Int64(now.timeIntervalSince1970 * 1000)
        switch when {
        case .now:
            return (.watched, WatchRecord(at: Double(nowMs), restore: .init(watchedAt: nowMs), text: "Watched {when}"))
        case let .date(ms):
            return (.watched, WatchRecord(at: Double(ms), restore: .init(watchedAt: ms), text: "Watched {when}"))
        case .release:
            // The air day is the server's to pick: its answer brings the restore.
            return (.watched, WatchRecord(text: "Watched on release day"))
        case .unknown:
            return (.undated, WatchRecord(restore: .init(watchedAt: nowMs, dateUnknown: true), text: "Watched · don’t remember when"))
        case let .restore(record):
            // Where it came from shows again once the server answers; Undo keeps it now.
            return record.dateUnknown
                ? (.undated, WatchRecord(restore: record, text: "Watched · don’t remember when"))
                : (.watched, WatchRecord(at: Double(record.watchedAt), restore: record, text: "Watched {when}"))
        }
    }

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

    /// Optimistically patches a cached `Season` (`focus`, `open`, `watched`, and `line`).
    public static func apply(
        _ command: SeriesMarkCommand,
        to season: inout Season,
        nextEpisode: Episode.Ref? = nil,
        ownsNextUp: Bool = true,
        now: Date = .now
    ) {
        switch command {
        case let .markEpisodes(items):
            // Each item keeps its own date: an Undo restores many records at once.
            let byWhen = Dictionary(grouping: items, by: \.when)
            for (when, group) in byWhen {
                let refs = Set(group.map { Episode.Ref(seasonNumber: $0.seasonNumber, episodeNumber: $0.episodeNumber) })
                let next = optimisticRecord(for: when, now: now)
                season.setMark(next.mark, for: refs, record: next.record, updateRecord: true, ownsNextUp: ownsNextUp)
            }

        case let .unmarkEpisodes(refs):
            season.setMark(.open, for: Set(refs), record: nil, updateRecord: true, ownsNextUp: ownsNextUp)

        case let .markScope(seasonNumber, when):
            guard seasonNumber.map({ $0 == season.number }) ?? (season.number > 0) else { return }
            let markWhen: MarkWhen = switch when {
            case .now: .now
            case .unknown: .unknown
            case let .date(ms): .date(ms)
            }
            let next = optimisticRecord(for: markWhen, now: now)
            // The API adds only what is open: watched episodes keep their dates.
            let open = Set(season.line.filter(\.mark.isOpen).map { Episode.Ref(seasonNumber: season.number, episodeNumber: $0.episodeNumber) })
            season.setMark(next.mark, for: open, record: next.record, updateRecord: true, ownsNextUp: ownsNextUp)

        case let .unmarkScope(seasonNumber):
            guard seasonNumber.map({ $0 == season.number }) ?? (season.number > 0) else { return }
            season.setMarkForAllAired(.open, record: nil, updateRecord: true, ownsNextUp: ownsNextUp)

        case .markNext:
            if let next = nextEpisode, next.seasonNumber == season.number {
                let rec = optimisticRecord(for: .now, now: now)
                season.setMark(rec.mark, for: [next], record: rec.record, updateRecord: true, ownsNextUp: ownsNextUp)
            }

        case let .prefs(patch):
            if let skip = patch.skip, !skip.isEmpty {
                season.setSkipped(true, codes: Set(skip), ownsNextUp: ownsNextUp)
            }
            if let unskip = patch.unskip, !unskip.isEmpty {
                season.setSkipped(false, codes: Set(unskip), ownsNextUp: ownsNextUp)
            }

        case .setInList:
            break
        }
    }

    /// Optimistically patches a `SeriesHistory` snapshot in place.
    public static func apply(
        _ command: SeriesMarkCommand,
        to history: inout SeriesHistory,
        nextEpisode: Episode.Ref? = nil,
        now: Date = .now
    ) {
        let nowMs = Int64(now.timeIntervalSince1970 * 1000)
        switch command {
        case let .markEpisodes(items):
            let byRef = Dictionary(
                items.map { (Episode.Ref(seasonNumber: $0.seasonNumber, episodeNumber: $0.episodeNumber), $0.when) },
                uniquingKeysWith: { _, latest in latest }
            )
            mutateHistory(&history) { seasonNumber, ep in
                let ref = Episode.Ref(seasonNumber: seasonNumber, episodeNumber: ep.episodeNumber)
                guard let when = byRef[ref] else { return }
                switch when {
                case .unknown:
                    ep.mark = .undated
                    ep.dateUnknown = true
                    ep.watchedAt = nil
                case let .date(ms):
                    ep.mark = .watched
                    ep.dateUnknown = false
                    ep.watchedAt = ms
                case let .restore(record):
                    ep.mark = record.dateUnknown ? .undated : .watched
                    ep.dateUnknown = record.dateUnknown
                    ep.watchedAt = record.dateUnknown ? nil : record.watchedAt
                    ep.restore = record
                case .now, .release:
                    ep.mark = .watched
                    ep.dateUnknown = false
                    ep.watchedAt = nowMs
                }
            }

        case let .unmarkEpisodes(refs):
            let refSet = Set(refs)
            mutateHistory(&history) { seasonNumber, ep in
                if refSet.contains(Episode.Ref(seasonNumber: seasonNumber, episodeNumber: ep.episodeNumber)) {
                    ep.mark = .open
                    ep.dateUnknown = false
                    ep.watchedAt = nil
                }
            }

        case let .markScope(seasonNumber, when):
            let undated: Bool = if case .unknown = when { true } else { false }
            let stamped: Int64? = switch when {
            case .unknown: nil
            case .now: nowMs
            case let .date(ms): ms
            }
            mutateHistory(&history) { sNum, ep in
                // Only what is open: watched keeps its date, skipped stays skipped.
                guard seasonNumber.map({ $0 == sNum }) ?? (sNum > 0), ep.isOpen else { return }
                ep.mark = undated ? .undated : .watched
                ep.dateUnknown = undated
                ep.watchedAt = stamped
            }

        case let .unmarkScope(seasonNumber):
            mutateHistory(&history) { sNum, ep in
                guard seasonNumber.map({ $0 == sNum }) ?? (sNum > 0), ep.isWatched else { return }
                ep.mark = .open
                ep.dateUnknown = false
                ep.watchedAt = nil
            }

        case .markNext:
            if let next = nextEpisode {
                mutateHistory(&history) { sNum, ep in
                    if sNum == next.seasonNumber && ep.episodeNumber == next.episodeNumber {
                        ep.mark = .watched
                        ep.dateUnknown = false
                        ep.watchedAt = nowMs
                    }
                }
            }

        case let .prefs(patch):
            if let never = patch.neverAskBefore {
                history.neverAskBefore = never
            }
            if let skip = patch.skip, !skip.isEmpty {
                let codeSet = Set(skip)
                mutateHistory(&history) { _, ep in
                    if codeSet.contains(ep.code) {
                        ep.mark = .skipped
                        ep.dateUnknown = false
                        ep.watchedAt = nil
                    }
                }
            }
            if let unskip = patch.unskip, !unskip.isEmpty {
                let codeSet = Set(unskip)
                mutateHistory(&history) { _, ep in
                    if codeSet.contains(ep.code), ep.mark == .skipped {
                        ep.mark = .open
                    }
                }
            }

        case .setInList:
            break
        }
    }

    /// Optimistically patches an open `Episode` modal's mark and record row.
    public static func apply(
        _ command: SeriesMarkCommand,
        to episode: inout Episode,
        now: Date = .now
    ) {
        switch command {
        case let .markEpisodes(items):
            guard let item = items.first(where: {
                $0.seasonNumber == episode.seasonNumber && $0.episodeNumber == episode.episodeNumber
            }) else { return }
            let next = optimisticRecord(for: item.when, now: now)
            episode.mark = next.mark
            episode.record = next.record
            episode.sub = nil

        case let .unmarkEpisodes(refs):
            guard refs.contains(episode.ref) else { return }
            episode.mark = .open
            episode.record = nil
            episode.sub = nil

        case let .prefs(patch):
            if let skip = patch.skip, skip.contains(episode.code) {
                episode.mark = .skipped
                episode.record = WatchRecord(text: "Skipped")
                episode.sub = nil
            } else if let unskip = patch.unskip, unskip.contains(episode.code), episode.mark == .skipped {
                episode.mark = .open
                episode.record = nil
            }

        default:
            break
        }
    }

    /// Optimistically patches `HomeMe` + viewer ID sets for cross-screen Home sync.
    public static func apply(
        _ command: SeriesMarkCommand,
        seriesID: Int,
        to homeMe: inout HomeMe?,
        watchedIds: inout Set<Int>,
        watchlistIds: inout Set<Int>,
        hiddenIds: inout Set<Int>,
        now: Date = .now
    ) {
        switch command {
        case let .setInList(list, value):
            guard list == .watchlist else { return }
            if value {
                watchlistIds.insert(seriesID)
                hiddenIds.insert(seriesID)
            } else {
                watchlistIds.remove(seriesID)
            }

        case .markNext:
            watchlistIds.remove(seriesID)
            advanceContinueWatching(seriesID: seriesID, count: 1, markedCode: nil, homeMe: &homeMe, watchedIds: &watchedIds, hiddenIds: &hiddenIds, now: now)

        case let .markEpisodes(items):
            if !items.isEmpty {
                watchlistIds.remove(seriesID)
                let lastMarked = items.last.map { Episode.Ref.formatCode(season: $0.seasonNumber, episode: $0.episodeNumber) }
                advanceContinueWatching(seriesID: seriesID, count: items.count, markedCode: lastMarked, homeMe: &homeMe, watchedIds: &watchedIds, hiddenIds: &hiddenIds, now: now)
            }

        case let .markScope(seasonNumber, _):
            watchlistIds.remove(seriesID)
            if seasonNumber == nil {
                watchedIds.insert(seriesID)
                hiddenIds.insert(seriesID)
                removeFromContinueWatching(seriesID: seriesID, homeMe: &homeMe)
            } else if let seasonNumber,
                      let item = homeMe?.continueWatching?.items.first(where: { $0.seriesId == seriesID }),
                      item.season == seasonNumber {
                removeFromContinueWatching(seriesID: seriesID, homeMe: &homeMe)
                if !item.hasMoreAiredSeasons {
                    watchedIds.insert(seriesID)
                }
                hiddenIds.insert(seriesID)
            }

        case let .unmarkScope(seasonNumber):
            if seasonNumber == nil {
                watchedIds.remove(seriesID)
                removeFromContinueWatching(seriesID: seriesID, homeMe: &homeMe)
            }

        case let .prefs(patch):
            if case let .some(paused) = patch.paused, paused == "stop" || paused == "snooze" {
                removeFromContinueWatching(seriesID: seriesID, homeMe: &homeMe)
            }
            if case .some = patch.waitSeason {
                removeFromContinueWatching(seriesID: seriesID, homeMe: &homeMe)
            }
            if let skip = patch.skip, !skip.isEmpty,
               let item = homeMe?.continueWatching?.items.first(where: { $0.seriesId == seriesID }),
               skip.contains(item.code) {
                advanceContinueWatching(
                    seriesID: seriesID,
                    count: 1,
                    markedCode: nil,
                    isSkip: true,
                    homeMe: &homeMe,
                    watchedIds: &watchedIds,
                    hiddenIds: &hiddenIds,
                    now: now
                )
            }

        case let .unmarkEpisodes(refs):
            if !refs.isEmpty {
                watchedIds.remove(seriesID)
            }
        }
    }

    // MARK: Private

    private static func syncOptimisticProgress(_ me: inout SeriesMe) {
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

    private static func mutateHistory(
        _ history: inout SeriesHistory,
        body: (_ seasonNumber: Int, _ episode: inout SeriesHistory.EpisodeItem) -> Void
    ) {
        var totalWatched = 0
        for sIdx in history.seasons.indices {
            let sNum = history.seasons[sIdx].seasonNumber
            var seasonWatched = 0
            var seasonSkipped = 0
            for eIdx in history.seasons[sIdx].episodes.indices {
                let before = history.seasons[sIdx].episodes[eIdx]
                body(sNum, &history.seasons[sIdx].episodes[eIdx])
                let ep = history.seasons[sIdx].episodes[eIdx]
                // A record rewritten here is no longer the one the answer's restore puts back.
                if ep.restore == before.restore,
                   ep.mark != before.mark || ep.watchedAt != before.watchedAt || ep.dateUnknown != before.dateUnknown {
                    history.seasons[sIdx].episodes[eIdx].restore = nil
                }
                if ep.isWatched { seasonWatched += 1 }
                if ep.mark == .skipped { seasonSkipped += 1 }
            }
            history.seasons[sIdx].watchedCount = seasonWatched
            history.seasons[sIdx].skippedCount = seasonSkipped
            totalWatched += seasonWatched
        }
        history.watchedCount = totalWatched
    }

    private static func advanceContinueWatching(
        seriesID: Int,
        count: Int,
        markedCode: String?,
        isSkip: Bool = false,
        homeMe: inout HomeMe?,
        watchedIds: inout Set<Int>,
        hiddenIds: inout Set<Int>,
        now: Date
    ) {
        guard var me = homeMe, var cw = me.continueWatching,
              let index = cw.items.firstIndex(where: { $0.seriesId == seriesID }) else { return }
        var item = cw.items[index]
        let previousCode = item.code
        let nextWatched = isSkip ? item.watchedCount : min(item.totalCount, item.watchedCount + count)
        let nextDone = min(item.totalCount, item.seasonDone + count)
        let nextToWatch = max(0, item.toWatch - count)
        item.watchedCount = nextWatched
        item.airedCount = nextDone
        item.seasonDone = nextDone
        item.toWatch = nextToWatch
        if let mins = item.timeLeftMinutes, item.runtime > 0 {
            item.timeLeftMinutes = max(0, mins - Int((item.runtime * Double(count)).rounded()))
        }
        if nextToWatch == 0 || (nextDone >= item.totalCount && item.totalCount > 0) {
            cw.items.remove(at: index)
            cw.count = max(0, cw.count - 1)
            if !isSkip && nextDone >= item.totalCount && item.totalCount > 0 && !item.hasMoreAiredSeasons {
                watchedIds.insert(seriesID)
            }
            hiddenIds.insert(seriesID)
        } else {
            if !isSkip {
                item.lastWatchedCode = markedCode ?? previousCode
                item.lastWatchedAt = now.timeIntervalSince1970 * 1000
            }
            item.episode += count
            item.code = Episode.Ref.formatCode(season: item.season, episode: item.episode)
            item.episodeTitle = "Episode \(item.episode)"
            item.isLatest = false
            cw.items[index] = item
        }
        me.continueWatching = cw.items.isEmpty ? nil : cw
        homeMe = me
    }

    private static func removeFromContinueWatching(seriesID: Int, homeMe: inout HomeMe?) {
        guard var me = homeMe, var cw = me.continueWatching else { return }
        let before = cw.items.count
        cw.items.removeAll { $0.seriesId == seriesID }
        if cw.items.count != before {
            cw.count = max(0, cw.count - (before - cw.items.count))
            me.continueWatching = cw.items.isEmpty ? nil : cw
            homeMe = me
        }
    }
}
