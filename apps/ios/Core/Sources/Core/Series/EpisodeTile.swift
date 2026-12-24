/// An episode as a tile or row of the wall draws it.
public struct EpisodeTile: Decodable, Sendable, Equatable, Identifiable {
    /// `YYYY-MM-DD` or '': an upcoming tile's countdown is worded here
    /// (`RelativeDate.countdown`).
    public var airDate: String
    /// "Jun 26, 2024", '' without a date.
    public var airDateText: String
    /// "S03E05".
    public var code: String
    /// The overview, '' without one; the wall clamps it at two lines.
    public var description: String
    public var episodeNumber: Int
    public var mark: EpisodeMark
    /// The viewer's record; nil signed out and for unwatched episodes.
    public var record: WatchRecord?
    /// "28m", '' when unknown.
    public var runtime: String
    /// The minutes `runtime` words, 0 when unknown: what a total adds up.
    public var runtimeMinutes: Int
    public var seasonNumber: Int
    /// TMDB's still URL, '' without one.
    public var still: String
    public var title: String

    public var id: String { code }

    public var ref: Episode.Ref {
        Episode.Ref(seasonNumber: seasonNumber, episodeNumber: episodeNumber)
    }

    /// "E05": the code within its season, as the tiles show it.
    public var shortCode: String { ref.shortCode }
}
