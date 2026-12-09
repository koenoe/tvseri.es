import Foundation

extension SeriesMutations {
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
}
