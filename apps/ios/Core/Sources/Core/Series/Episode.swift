/// `GET /api/app/series/:id/seasons/:season/episodes/:episode`: the episode
/// sheet as the web's modal draws it: its facts, the viewer's record, the
/// ‹ › neighbours and the credits roll (people as text until Person).
public struct Episode: Decodable, Sendable, Equatable {
    /// Where an episode sits: its season and number.
    public struct Ref: Codable, Sendable, Hashable, Comparable {
        public var seasonNumber: Int
        public var episodeNumber: Int

        public init(seasonNumber: Int, episodeNumber: Int) {
            self.seasonNumber = seasonNumber
            self.episodeNumber = episodeNumber
        }

        public static func < (lhs: Ref, rhs: Ref) -> Bool {
            (lhs.seasonNumber, lhs.episodeNumber) < (rhs.seasonNumber, rhs.episodeNumber)
        }

        /// Canonical episode code (`"S02E05"`).
        public var code: String {
            Self.formatCode(season: seasonNumber, episode: episodeNumber)
        }

        /// Short code within a season (`"E05"`).
        public var shortCode: String {
            "E\(Self.twoDigit(episodeNumber))"
        }

        public static func formatCode(season: Int, episode: Int) -> String {
            "S\(twoDigit(season))E\(twoDigit(episode))"
        }

        /// Human-readable range for one or more refs (`"S02E01–S02E05"`, `"S02E03"`, or `""`).
        public static func codeRange(_ refs: [Ref]) -> String {
            guard let first = refs.first else { return "" }
            guard refs.count > 1, let last = refs.last else { return first.code }
            return "\(first.code)–\(last.code)"
        }

        private static func twoDigit(_ n: Int) -> String {
            n >= 0 && n < 10 ? "0\(n)" : "\(n)"
        }
    }

    public struct Credit: Decodable, Sendable, Equatable {
        public var people: [Person]
        /// "Directed by", "Guest starring".
        public var role: String
    }

    public struct Rating: Decodable, Sendable, Equatable {
        public var rated: Bool
        /// "8.4 IMDb", or "No rating" greyed out.
        public var text: String

        public init(rated: Bool, text: String) {
            self.rated = rated
            self.text = text
        }
    }

    /// `YYYY-MM-DD`, '' without a date.
    public var airDate: String
    /// "Jun 26, 2024", '' without a date.
    public var airDateText: String
    /// "S03E05".
    public var code: String
    /// In the roll's order: Directed by, Written by, Guest starring, Starring, the rest.
    public var credits: [Credit]
    public var description: String
    public var episodeNumber: Int
    public var mark: EpisodeMark
    /// The episode after it; nil at the end.
    public var next: Ref?
    /// "Episode 5 of 10".
    public var position: String
    public var previous: Ref?
    public var rating: Rating
    /// What the viewer did with it; nil signed out.
    public var record: WatchRecord?
    /// "28m", '' when unknown.
    public var runtime: String
    /// "Season 3", "Specials".
    public var season: String
    public var seasonNumber: Int
    public var still: String
    /// "Next up" under the record.
    public var sub: String?
    public var title: String

    private enum CodingKeys: String, CodingKey {
        case airDate, airDateText, code, credits, description, episodeNumber
        case mark, next, position, previous, rating, record, runtime
        case season, seasonNumber, still, sub, title
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        airDate = try c.decodeIfPresent(String.self, forKey: .airDate) ?? ""
        airDateText = try c.decode(String.self, forKey: .airDateText)
        code = try c.decode(String.self, forKey: .code)
        credits = try c.decode([Credit].self, forKey: .credits)
        description = try c.decode(String.self, forKey: .description)
        episodeNumber = try c.decode(Int.self, forKey: .episodeNumber)
        mark = try c.decode(EpisodeMark.self, forKey: .mark)
        next = try c.decodeIfPresent(Ref.self, forKey: .next)
        position = try c.decode(String.self, forKey: .position)
        previous = try c.decodeIfPresent(Ref.self, forKey: .previous)
        rating = try c.decode(Rating.self, forKey: .rating)
        record = try c.decodeIfPresent(WatchRecord.self, forKey: .record)
        runtime = try c.decode(String.self, forKey: .runtime)
        season = try c.decode(String.self, forKey: .season)
        seasonNumber = try c.decode(Int.self, forKey: .seasonNumber)
        still = try c.decode(String.self, forKey: .still)
        sub = try c.decodeIfPresent(String.self, forKey: .sub)
        title = try c.decode(String.self, forKey: .title)
    }

    public init(
        airDate: String = "",
        airDateText: String,
        code: String,
        credits: [Credit],
        description: String,
        episodeNumber: Int,
        mark: EpisodeMark,
        next: Ref?,
        position: String,
        previous: Ref?,
        rating: Rating,
        record: WatchRecord?,
        runtime: String,
        season: String,
        seasonNumber: Int,
        still: String,
        sub: String?,
        title: String
    ) {
        self.airDate = airDate
        self.airDateText = airDateText
        self.code = code
        self.credits = credits
        self.description = description
        self.episodeNumber = episodeNumber
        self.mark = mark
        self.next = next
        self.position = position
        self.previous = previous
        self.rating = rating
        self.record = record
        self.runtime = runtime
        self.season = season
        self.seasonNumber = seasonNumber
        self.still = still
        self.sub = sub
        self.title = title
    }

    public var ref: Ref {
        Ref(seasonNumber: seasonNumber, episodeNumber: episodeNumber)
    }
}

extension Screen where Value == Episode {
    /// The episode for everyone, without a record.
    public static func episode(_ ref: Episode.Ref, of series: Int) -> Screen {
        Screen(key: "series-\(series)-s\(ref.seasonNumber)e\(ref.episodeNumber)", path: path(ref, of: series), access: .public)
    }

    /// The episode with the signed-in member's watch record and Next up state.
    public static func memberEpisode(_ ref: Episode.Ref, of series: Int) -> Screen {
        Screen(key: "series-\(series)-s\(ref.seasonNumber)e\(ref.episodeNumber)-me", path: "\(path(ref, of: series))/me")
    }

    /// The episode as the viewer reads it: with their record signed in.
    public static func episode(_ ref: Episode.Ref, of series: Int, signedIn: Bool) -> Screen {
        signedIn ? .memberEpisode(ref, of: series) : .episode(ref, of: series)
    }

    private static func path(_ ref: Episode.Ref, of series: Int) -> String {
        "/api/app/series/\(series)/seasons/\(ref.seasonNumber)/episodes/\(ref.episodeNumber)"
    }
}
