import Foundation

extension SeriesMutations {
    /// Draws a write on the history sheet's episodes and their counts.
    static func apply(
        _ command: SeriesMarkCommand,
        to history: inout SeriesHistory,
        nextEpisode: Episode.Ref? = nil,
        now: Date = .now
    ) {
        if case let .prefs(patch) = command, let never = patch.neverAskBefore {
            history.neverAskBefore = never
        }
        let marking = marking(command, nextEpisode: nextEpisode, now: now)
        for s in history.seasons.indices {
            for e in history.seasons[s].episodes.indices {
                let episode = history.seasons[s].episodes[e]
                let ref = Episode.Ref(seasonNumber: history.seasons[s].seasonNumber, episodeNumber: episode.episodeNumber)
                guard let change = marking(ref, episode.mark) else { continue }
                history.seasons[s].episodes[e].mark = change.mark
                history.seasons[s].episodes[e].dateUnknown = change.mark == .undated
                // A release day is the server's to pick: now, until it answers.
                history.seasons[s].episodes[e].watchedAt = change.mark == .watched
                    ? Int64(change.record?.at ?? now.timeIntervalSince1970 * 1000)
                    : nil
            }
            history.seasons[s].watchedCount = history.seasons[s].episodes.count(where: \.isWatched)
            history.seasons[s].skippedCount = history.seasons[s].episodes.count { $0.mark == .skipped }
        }
        history.watchedCount = history.seasons.reduce(0) { $0 + $1.watchedCount }
    }
}
