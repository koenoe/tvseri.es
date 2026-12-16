import Foundation

extension SeriesMutations {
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

        case let .stopAt(target):
            mutateHistory(&history) { sNum, ep in
                guard sNum > 0, ep.isAired else { return }
                if Episode.Ref(seasonNumber: sNum, episodeNumber: ep.episodeNumber) <= target {
                    guard ep.isOpen else { return }
                    ep.mark = .undated
                    ep.dateUnknown = true
                    ep.watchedAt = nil
                } else if ep.isWatched {
                    ep.mark = .open
                    ep.dateUnknown = false
                    ep.watchedAt = nil
                }
            }

        case .setInList:
            break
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
}
