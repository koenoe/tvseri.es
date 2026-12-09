import Foundation

/// One episode as it was before a press: its mark and, when watched, the
/// record Undo puts back. Every surface builds these from what it draws (a
/// wall tile, the episode sheet, the history), so Undo has one rule.
public struct EpisodeState: Sendable, Equatable {
    public var ref: Episode.Ref
    public var mark: EpisodeMark
    /// The watch record as it was; nil unless watched.
    public var record: RestoreWhen?

    public init(ref: Episode.Ref, mark: EpisodeMark, record: RestoreWhen? = nil) {
        self.ref = ref
        self.mark = mark
        self.record = mark.isWatched ? record : nil
    }

    /// An open episode: what "before too" marks.
    public static func open(_ ref: Episode.Ref) -> EpisodeState {
        EpisodeState(ref: ref, mark: .open)
    }

    /// An episode a screen marked a moment ago and holds no record for (a
    /// Profile lane's eye): watched now, so taking it back has an Undo.
    public static func justMarked(_ ref: Episode.Ref, now: Date = .now) -> EpisodeState {
        EpisodeState(ref: ref, mark: .watched, record: RestoreWhen(watchedAt: Int64(now.timeIntervalSince1970 * 1000)))
    }
}

extension EpisodeState {
    /// An episode as a surface draws it (its mark and the record's words),
    /// its record ready for Undo.
    init(ref: Episode.Ref, mark: EpisodeMark, drawn record: WatchRecord?, now: Date) {
        self.init(
            ref: ref,
            mark: mark,
            record: mark.isWatched ? (record ?? WatchRecord(text: "")).restore(undated: mark == .undated, now: now) : nil
        )
    }
}

extension EpisodeTile {
    /// This wall tile before a press.
    public func state(now: Date = .now) -> EpisodeState {
        EpisodeState(ref: ref, mark: mark, drawn: record, now: now)
    }
}

extension Episode {
    /// The open episode sheet's episode before a press.
    public func state(now: Date = .now) -> EpisodeState {
        EpisodeState(ref: ref, mark: mark, drawn: record, now: now)
    }
}

extension SeriesHistory.EpisodeItem {
    /// This history row before a press, with its runtime so a record TMDB no
    /// longer lists comes back whole.
    public func state(season: Int, now: Date = .now) -> EpisodeState {
        let ref = Episode.Ref(seasonNumber: season, episodeNumber: episodeNumber)
        guard isWatched else { return EpisodeState(ref: ref, mark: mark) }
        let dated = dateUnknown ? nil : watchedAt
        return EpisodeState(
            ref: ref,
            mark: mark,
            record: RestoreWhen(
                watchedAt: dated ?? Int64(now.timeIntervalSince1970 * 1000),
                dateUnknown: dated == nil,
                source: source?.wireValue,
                runtime: runtime > 0 ? runtime : nil
            )
        )
    }
}

extension SeriesHistory {
    /// Every episode's state, regular seasons and specials alike.
    public func states(now: Date = .now) -> [EpisodeState] {
        seasons.flatMap { season in
            season.episodes.map { $0.state(season: season.seasonNumber, now: now) }
        }
    }

    /// The states of `refs`, in their order; refs the history doesn't list are left out.
    public func states(of refs: [Episode.Ref], now: Date = .now) -> [EpisodeState] {
        let all = Dictionary(states(now: now).map { ($0.ref, $0) }, uniquingKeysWith: { first, _ in first })
        return refs.compactMap { all[$0] }
    }
}
