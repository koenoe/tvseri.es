import Foundation

/// One episode as a surface draws it before a press: what a plan needs to
/// pick its writes (marked, open or skipped). Undo is the server's.
public struct EpisodeState: Sendable, Equatable {
    public var ref: Episode.Ref
    public var mark: EpisodeMark

    public init(ref: Episode.Ref, mark: EpisodeMark) {
        self.ref = ref
        self.mark = mark
    }

    /// An open episode: what "before too" marks.
    public static func open(_ ref: Episode.Ref) -> EpisodeState {
        EpisodeState(ref: ref, mark: .open)
    }
}

extension EpisodeTile {
    /// This wall tile before a press.
    public func state() -> EpisodeState {
        EpisodeState(ref: ref, mark: mark)
    }
}

extension Episode {
    /// The open episode sheet's episode before a press.
    public func state() -> EpisodeState {
        EpisodeState(ref: ref, mark: mark)
    }
}

extension SeriesHistory.EpisodeItem {
    /// This history row before a press.
    public func state(season: Int) -> EpisodeState {
        EpisodeState(ref: Episode.Ref(seasonNumber: season, episodeNumber: episodeNumber), mark: mark)
    }
}

extension SeriesHistory {
    /// Every episode's state, regular seasons and specials alike.
    public func states() -> [EpisodeState] {
        seasons.flatMap { season in
            season.episodes.map { $0.state(season: season.seasonNumber) }
        }
    }

    /// The states of `refs`, in their order; refs the history doesn't list are left out.
    public func states(of refs: [Episode.Ref]) -> [EpisodeState] {
        let all = Dictionary(states().map { ($0.ref, $0) }, uniquingKeysWith: { first, _ in first })
        return refs.compactMap { all[$0] }
    }
}
