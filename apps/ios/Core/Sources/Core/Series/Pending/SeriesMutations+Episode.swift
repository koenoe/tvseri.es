import Foundation

extension SeriesMutations {
    /// Draws a write on an episode read on its own (the episode sheet).
    static func apply(
        _ command: SeriesMarkCommand,
        to episode: inout Episode,
        nextEpisode: Episode.Ref? = nil,
        now: Date = .now
    ) {
        guard let change = marking(command, nextEpisode: nextEpisode, now: now)(episode.ref, episode.mark) else { return }
        episode.mark = change.mark
        episode.record = change.record
        episode.sub = nil
    }
}
