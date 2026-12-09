import Foundation

/// Source identifier for episode watch records and the History `?from=` filter.
public enum ProfileWatchSource: String, OpenEnum {
    case netflixSync = "netflix-sync"
    case primeSync = "prime-sync"
    case disneySync = "disney-sync"
    case hbomaxSync = "hbomax-sync"
    case paramountSync = "paramount-sync"
    case appletvSync = "appletv-sync"
    case bbcSync = "bbc-sync"
    case plex
    case csv
    case here
    case unknown
}

/// `GET /api/app/u/[username]/history`: Chronological watch diary grouped by month and day.
public struct ProfileHistory: Decodable, Sendable, Equatable {
    public struct Episode: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var code: String
        public var episode: Int
        public var key: String
        public var runtimeText: String
        public var season: Int
        public var source: WatchRecord.Source?
        public var title: String?
    }

    public struct Row: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var backdropColor: String
        public var bulk: Bool
        public var countText: String?
        public var episodes: [Episode]
        public var episodeTitle: String?
        public var isNewToYou: Bool
        public var key: String
        public var onWatchlist: Bool
        public var poster: String
        public var range: String
        public var runtimeText: String
        public var season: Int
        public var seriesId: Int
        public var slug: String
        public var source: WatchRecord.Source?
        public var title: String
    }

    public struct Day: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var day: Int
        public var key: String
        public var rows: [Row]
        public var weekday: String
    }

    public struct Month: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var days: [Day]
        public var key: String
        public var summary: String
        public var title: String
    }

    public struct SourceRow: Decodable, Sendable, Equatable, Identifiable {
        public var count: Int
        public var id: ProfileWatchSource
        public var label: String
        public var logo: String?
        public var name: String
    }

    public struct CameFrom: Decodable, Sendable, Equatable {
        public var active: ProfileWatchSource?
        public var activeCount: Int?
        public var activeLabel: String?
        public var sources: [SourceRow]
        public var totalCount: Int
        public var unknownLine: String?
    }

    public struct FilterZero: Decodable, Sendable, Equatable {
        public var body: String
        public var nextMonthKey: String?
        public var nextMonthTitle: String?
        public var title: String
    }

    public struct JumpMonth: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var count: Int
        public var key: String
        public var label: String
        public var runtimeText: String
        public var shortLabel: String
    }

    public struct JumpYear: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { year }
        public var count: Int
        public var months: [JumpMonth]
        public var year: Int
    }

    public struct ThisWeek: Decodable, Sendable, Equatable {
        public var count: Int
        public var latestLabel: String?
    }

    public struct Jump: Decodable, Sendable, Equatable {
        public var thisWeek: ThisWeek?
        public var years: [JumpYear]
    }

    public struct NewerMonth: Decodable, Sendable, Equatable {
        public var key: String
        public var title: String
    }

    public var cameFrom: CameFrom?
    public var episodesCount: Int
    public var filterZero: FilterZero?
    public var isOwner: Bool
    public var jump: Jump
    public var months: [Month]
    public var newerMonth: NewerMonth?
    public var nextCursor: String?
    public var timeZone: String
    public var undatedCount: Int
    public var undatedLine: String?
    public var username: String
}
