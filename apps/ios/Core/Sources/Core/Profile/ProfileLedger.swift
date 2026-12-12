import Foundation

/// `GET /api/app/me/ledger/[id]`: Season ledger for a single series — per-season
/// visual runs (`watched`, `skipped`, `gap`, `unaired`) and the individual open
/// missing episodes in order.
public struct ProfileLedger: Decodable, Sendable, Equatable, Identifiable {
    public enum RunKind: String, OpenEnum {
        case gap
        case skipped
        case unaired
        case watched
        case unknown
    }

    public struct Run: Decodable, Sendable, Equatable {
        public var from: Int
        public var kind: RunKind
        public var to: Int

        public init(from: Int, kind: RunKind, to: Int) {
            self.from = from
            self.kind = kind
            self.to = to
        }
    }

    public struct Season: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { season }
        public var episodeCount: Int
        public var runs: [Run]
        public var season: Int

        public init(episodeCount: Int, runs: [Run], season: Int) {
            self.episodeCount = episodeCount
            self.runs = runs
            self.season = season
        }
    }

    public struct Hole: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { "\(season)-\(episode)" }
        public var airDate: String
        public var airDateText: String
        public var code: String
        public var episode: Int
        public var season: Int
        public var title: String

        public init(
            airDate: String,
            airDateText: String,
            code: String,
            episode: Int,
            season: Int,
            title: String
        ) {
            self.airDate = airDate
            self.airDateText = airDateText
            self.code = code
            self.episode = episode
            self.season = season
            self.title = title
        }
    }

    public var id: Int { seriesId }
    public var holes: [Hole]
    public var openCount: Int
    public var poster: String
    public var seasonCount: Int
    public var seasons: [Season]
    public var seriesId: Int
    public var slug: String
    public var title: String

    public init(
        holes: [Hole],
        openCount: Int,
        poster: String,
        seasonCount: Int,
        seasons: [Season],
        seriesId: Int,
        slug: String,
        title: String
    ) {
        self.holes = holes
        self.openCount = openCount
        self.poster = poster
        self.seasonCount = seasonCount
        self.seasons = seasons
        self.seriesId = seriesId
        self.slug = slug
        self.title = title
    }
}
