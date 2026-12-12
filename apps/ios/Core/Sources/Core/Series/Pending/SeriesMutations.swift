import Foundation

/// The pending half of the store (the web's `applyPending`): pure reducers
/// that draw a write on what the server last answered, one per thing a
/// screen draws, so every surface shows the same write the same way.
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

}
