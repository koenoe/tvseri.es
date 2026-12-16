import Foundation

extension SeriesMutations {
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

        case let .stopAt(target):
            guard season.number > 0 else { return }
            let undated = optimisticRecord(for: .unknown, now: now)
            let line = season.line.map { (ref: Episode.Ref(seasonNumber: season.number, episodeNumber: $0.episodeNumber), mark: $0.mark) }
            // Up to the stop what is open is marked; after it what is watched is unmarked.
            let marked = Set(line.filter { $0.ref <= target && $0.mark.isOpen }.map(\.ref))
            let unmarked = Set(line.filter { $0.ref > target && $0.mark.isWatched }.map(\.ref))
            season.setMark(undated.mark, for: marked, record: undated.record, updateRecord: true, ownsNextUp: ownsNextUp)
            season.setMark(.open, for: unmarked, record: nil, updateRecord: true, ownsNextUp: ownsNextUp)

        case .setInList:
            break
        }
    }
}
