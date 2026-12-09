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
public struct ProfileHistory: Sendable, Equatable {
    public struct Episode: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var code: String
        public var episode: Int
        public var key: String
        /// The minutes `runtimeText` words, 0 when unknown.
        public var runtimeMinutes: Int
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
        /// The row's minutes, its episodes' added up; 0 when unknown.
        public var runtimeMinutes: Int
        public var runtimeText: String
        public var season: Int
        public var seriesId: Int
        public var slug: String
        public var source: WatchRecord.Source?
        public var title: String
    }

    public struct Day: Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var day: Int
        public var key: String
        public var rows: [Row]
        public var weekday: String
    }

    public struct Month: Sendable, Equatable, Identifiable {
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

        /// One line of the Came from pick: Everything, then each source.
        public struct Choice: Sendable, Equatable, Identifiable {
            /// Nil is Everything.
            public var source: ProfileWatchSource?
            public var label: String
            public var count: Int
            public var logo: String?
            public var isActive: Bool
            public var id: String { source?.rawValue ?? "everything" }
        }

        /// Everything, then each counted source, CSV imports included, as
        /// the web's Came from lists them.
        public var choices: [Choice] {
            let everything = Choice(source: nil, label: "Everything", count: totalCount, logo: nil, isActive: active == nil)
            return [everything] + sources.map { row in
                Choice(source: row.id, label: row.label, count: row.count, logo: row.logo, isActive: active == row.id)
            }
        }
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
        /// A month's name under its year in the index: "November", not
        /// "November 2026" again.
        public func name(of month: JumpMonth) -> String {
            let suffix = " \(year)"
            return month.label.hasSuffix(suffix) ? String(month.label.dropLast(suffix.count)) : month.label
        }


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

        /// The newest month the index lists: where the diary starts.
        public var newestMonth: String? { years.first?.months.first?.key }

        public init(thisWeek: ThisWeek? = nil, years: [JumpYear] = []) {
            self.thisWeek = thisWeek
            self.years = years
        }
    }

    public struct NewerMonth: Decodable, Sendable, Equatable {
        public var key: String
        public var title: String
    }

    /// Like `filterZero` and `newerMonth`, nil by design or when it didn't
    /// decode: either hides.
    public var cameFrom: CameFrom?
    public var episodesCount: Int
    public var filterZero: FilterZero?
    public var isOwner: Bool
    /// Empty when it didn't decode: Jump to hides.
    public var jump: Jump
    /// A month, day or row that doesn't decode is skipped, never the diary.
    public var months: [Month]
    public var newerMonth: NewerMonth?
    public var nextCursor: String?
    public var timeZone: String
    public var undatedCount: Int
    public var undatedLine: String?
    public var username: String
}

extension ProfileHistory: Decodable {
    private enum CodingKeys: String, CodingKey {
        case cameFrom, episodesCount, filterZero, isOwner, jump, months, newerMonth, nextCursor, timeZone,
             undatedCount, undatedLine, username
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        episodesCount = try c.decode(Int.self, forKey: .episodesCount)
        isOwner = try c.decode(Bool.self, forKey: .isOwner)
        nextCursor = try c.decodeIfPresent(String.self, forKey: .nextCursor)
        timeZone = try c.decode(String.self, forKey: .timeZone)
        undatedCount = try c.decode(Int.self, forKey: .undatedCount)
        username = try c.decode(String.self, forKey: .username)
        undatedLine = c.section(String.self, forKey: .undatedLine)
        cameFrom = c.section(CameFrom.self, forKey: .cameFrom)
        filterZero = c.section(FilterZero.self, forKey: .filterZero)
        newerMonth = c.section(NewerMonth.self, forKey: .newerMonth)
        jump = c.section(Jump.self, forKey: .jump) ?? Jump()
        // A list that failed is a failed read, never "Nothing watched yet".
        months = try c.lossyList([Month].self, forKey: .months)
    }
}

extension ProfileHistory.Month: Decodable {
    private enum CodingKeys: String, CodingKey {
        case days, key, summary, title
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        key = try c.decode(String.self, forKey: .key)
        summary = try c.decode(String.self, forKey: .summary)
        title = try c.decode(String.self, forKey: .title)
        days = try c.decode(Lossy<ProfileHistory.Day>.self, forKey: .days).elements
    }
}

extension ProfileHistory.Day: Decodable {
    private enum CodingKeys: String, CodingKey {
        case day, key, rows, weekday
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        day = try c.decode(Int.self, forKey: .day)
        key = try c.decode(String.self, forKey: .key)
        weekday = try c.decode(String.self, forKey: .weekday)
        rows = try c.decode(Lossy<ProfileHistory.Row>.self, forKey: .rows).elements
    }
}

extension ProfileHistory.Row {
    /// The rest of this series' day from the next page: pages end at 100
    /// episodes, not at a day, so a day can arrive in two halves with the same
    /// key. The episodes join one row and its words follow, as the web
    /// regroups every loaded item into rows (`toRow`, `lib/profile/diary.ts`).
    public func merging(_ rest: Self) -> Self {
        let seen = Set(episodes.map(\.key))
        let added = rest.episodes.filter { !seen.contains($0.key) }
        guard !added.isEmpty else { return self }
        let all = (episodes + added).sorted { ($0.season, $0.episode) < ($1.season, $1.episode) }
        var row = self
        row.episodes = all
        row.countText = "\(all.count) episodes"
        row.episodeTitle = nil
        row.range = MarkingCopy.episodeRun(all.map { Episode.Ref(seasonNumber: $0.season, episodeNumber: $0.episode) })
        row.season = all.last?.season ?? season
        // An episode's key ends in its watchedAt: one time for all is a bulk mark.
        row.bulk = Set(all.map { $0.key.split(separator: ":").last ?? "" }).count == 1
        row.runtimeMinutes = all.reduce(0) { $0 + $1.runtimeMinutes }
        row.runtimeText = row.runtimeMinutes > 0 ? DurationFormat.minutes(row.runtimeMinutes) : ""
        if source != rest.source {
            // Mixed sources: no head tag, each line its own (`runTags`).
            row.source = nil
            row.episodes = all.map { episode in
                var line = episode
                if line.source == nil {
                    line.source = seen.contains(episode.key) ? source : rest.source
                }
                return line
            }
        }
        return row
    }
}
