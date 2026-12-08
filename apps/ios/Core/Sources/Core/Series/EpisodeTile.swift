/// An episode as a tile or row of the wall draws it.
public struct EpisodeTile: Decodable, Sendable, Equatable, Identifiable {
    /// `YYYY-MM-DD` or '': an upcoming tile's countdown is worded here
    /// (`RelativeDate.countdown`).
    public var airDate: String
    /// "Jun 26, 2024", '' without a date.
    public var airDateText: String
    /// "S03E05".
    public var code: String
    /// The overview, '' without one (and in answers cached before the field
    /// shipped); the wall clamps it at two lines.
    public var description: String
    public var episodeNumber: Int
    public var mark: EpisodeMark
    /// The viewer's record; nil signed out and for unwatched episodes.
    public var record: WatchRecord?
    /// "28m", '' when unknown.
    public var runtime: String
    public var seasonNumber: Int
    /// TMDB's still URL, '' without one.
    public var still: String
    public var title: String

    public var id: String { code }

    private enum CodingKeys: String, CodingKey {
        case airDate, airDateText, code, description, episodeNumber, mark, record, runtime, seasonNumber, still, title
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        airDate = try container.decode(String.self, forKey: .airDate)
        airDateText = try container.decode(String.self, forKey: .airDateText)
        code = try container.decode(String.self, forKey: .code)
        description = try container.decodeIfPresent(String.self, forKey: .description) ?? ""
        episodeNumber = try container.decode(Int.self, forKey: .episodeNumber)
        mark = try container.decode(EpisodeMark.self, forKey: .mark)
        record = try container.decodeIfPresent(WatchRecord.self, forKey: .record)
        runtime = try container.decode(String.self, forKey: .runtime)
        seasonNumber = try container.decode(Int.self, forKey: .seasonNumber)
        still = try container.decode(String.self, forKey: .still)
        title = try container.decode(String.self, forKey: .title)
    }

    public var ref: Episode.Ref {
        Episode.Ref(seasonNumber: seasonNumber, episodeNumber: episodeNumber)
    }

    /// "E05": the code within its season, as the tiles show it.
    public var shortCode: String {
        guard let index = code.firstIndex(of: "E") else { return code }
        return String(code[index...])
    }

    /// Previous `MarkWhen` to restore on undo after unmarking this tile.
    public var previousWhen: MarkWhen {
        if mark == .undated { return .unknown }
        return record?.previousWhen ?? .now
    }
}
