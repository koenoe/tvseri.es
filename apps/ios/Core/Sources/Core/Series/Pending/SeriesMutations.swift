import Foundation

/// The pending half of the store (the web's `applyPending`): pure reducers
/// that draw a write on what the server last answered, one per thing a
/// screen draws, so every surface shows the same write the same way.
public enum SeriesMutations {
    /// What a write makes of one episode, from its mark now: its new mark
    /// and record, or nil where the write leaves it as it is.
    typealias Marking = (Episode.Ref, EpisodeMark) -> (mark: EpisodeMark, record: WatchRecord?)?

    /// The one rule (the web's `applyOp`) the season wall, the history sheet,
    /// the episode sheet and the lanes draw a write by. Built once per write,
    /// lookups included, then asked for each episode.
    static func marking(_ command: SeriesMarkCommand, nextEpisode: Episode.Ref? = nil, now: Date = .now) -> Marking {
        /// The whole series is its regular seasons.
        func covers(_ season: Int?, _ ref: Episode.Ref) -> Bool {
            season.map { $0 == ref.seasonNumber } ?? (ref.seasonNumber > 0)
        }
        switch command {
        case let .markEpisodes(items):
            // Each item keeps its own date: an Undo restores many at once.
            let marked = Dictionary(items.map { ($0.ref, watched($0.when, now: now)) }, uniquingKeysWith: { _, latest in latest })
            return { ref, _ in marked[ref] }

        case let .unmarkEpisodes(refs):
            let refs = Set(refs)
            return { ref, _ in refs.contains(ref) ? (.open, nil) : nil }

        case let .markScope(season, when):
            let marked = switch when {
            case .now: watched(.now, now: now)
            case .unknown: watched(.unknown, now: now)
            case let .date(ms): watched(.date(ms), now: now)
            }
            // Only what is open: watched keeps its date, skipped stays skipped.
            return { ref, mark in covers(season, ref) && mark.isOpen ? marked : nil }

        case let .unmarkScope(season):
            return { ref, mark in covers(season, ref) && mark.isWatched ? (.open, nil) : nil }

        case .markNext:
            let marked = watched(.now, now: now)
            return { ref, _ in ref == nextEpisode ? marked : nil }

        case let .stopAt(target):
            let marked = watched(.unknown, now: now)
            // Up to the stop what is open is marked; after it what is watched is unmarked.
            return { ref, mark in
                guard ref.seasonNumber > 0 else { return nil }
                if ref <= target { return mark.isOpen ? marked : nil }
                return mark.isWatched ? (.open, nil) : nil
            }

        case let .prefs(patch):
            let (skip, unskip) = (Set(patch.skip ?? []), Set(patch.unskip ?? []))
            return { ref, mark in
                if skip.contains(ref.code) { return (.skipped, WatchRecord(text: "Skipped")) }
                return mark == .skipped && unskip.contains(ref.code) ? (.open, nil) : nil
            }

        case .setInList:
            return { _, _ in nil }
        }
    }

    private static func watched(_ when: MarkWhen, now: Date) -> (mark: EpisodeMark, record: WatchRecord?) {
        switch when {
        case .now:
            (.watched, WatchRecord(at: (now.timeIntervalSince1970 * 1000).rounded(.towardZero), text: "Watched {when}"))
        case let .date(ms):
            (.watched, WatchRecord(at: Double(ms), text: "Watched {when}"))
        case .release:
            // The air day is the server's to pick.
            (.watched, WatchRecord(text: "Watched on release day"))
        case .unknown:
            (.undated, WatchRecord(text: "Watched · don’t remember when"))
        case let .restore(record):
            // Where it came from shows again once the server answers.
            watched(record.dateUnknown ? .unknown : .date(record.watchedAt), now: now)
        }
    }
}
