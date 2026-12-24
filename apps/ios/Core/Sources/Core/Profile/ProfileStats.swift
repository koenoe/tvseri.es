import Foundation

/// `GET /api/app/u/[username]/stats/[year]`: Public yearly Stats page payload.
public struct ProfileStats: Sendable, Equatable {
    public struct YearSummary: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { year }
        public var episodeCount: Int
        public var weeklyCounts: [Int]
        public var year: Int
    }

    public struct Tile: Decodable, Sendable, Equatable, Identifiable {
        public enum DeltaTone: String, OpenEnum {
            case cyan
            case neutral
            case pink
            case unknown
        }

        public enum ID: String, OpenEnum {
            case average
            case episodes
            case favourites
            case runtime
            case series
            case streak
            case unknown
        }

        public var deltaText: String?
        public var deltaTone: DeltaTone
        public var id: ID
        public var label: String
        public var subtext: String?
        public var value: String
    }

    public struct ShowRow: Decodable, Sendable, Equatable, Identifiable {
        public enum Status: String, OpenEnum {
            case finished
            case paused
            case stillWatching = "still-watching"
            case unknown
        }

        public var id: Int { seriesId }
        public var activeWeeks: [Int]
        public var backdropColor: String
        public var firstWeek: Int
        public var lastWeek: Int
        /// "Jan – Feb", "Apr": where the row's line sits, for a window that
        /// misses it.
        public var months: String
        public var orderIndex: Int
        /// 0 = most hours (ties in the order watched).
        public var rank: Int
        public var runtimeText: String
        public var seriesId: Int
        public var status: Status
        public var title: String
    }

    public struct Moment: Decodable, Sendable, Equatable {
        public var backdrop: String
        public var backdropColor: String
        public var code: String
        public var dateText: String
        public var episodeTitle: String
        public var logo: String
        public var runtimeText: String
        public var seriesId: Int
        public var still: String
        public var title: String
    }

    public struct FinishedItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdrop: String
        public var backdropColor: String
        public var facts: [String]
        public var finishedDateText: String
        public var logo: String
        public var runtimeText: String
        public var seriesId: Int
        public var title: String
    }

    public struct DayCell: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { date }
        public var date: String
        public var step: Int
    }

    public struct Poster: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var poster: String
        public var seriesId: Int
        public var title: String
    }

    public struct GenreRow: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { name }
        public var count: Int
        public var fraction: Double
        public var name: String
    }

    public struct UsedService: Decodable, Sendable, Equatable, Identifiable {
        public enum StatusKind: String, OpenEnum {
            case listed
            case notListed = "not-listed"
            case synced
            case unknown
        }

        public var id: String { name }
        public var count: Int
        public var fraction: Double
        public var logo: String
        public var name: String
        public var statusKind: StatusKind
        public var statusLong: String
        public var statusShort: String
        /// "Billions, Barry, The Pitt and 30 more"
        public var subtitle: String?
    }

    public struct UnusedService: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { name }
        public var logo: String
        public var name: String
        public var statusLong: String
        public var statusShort: String
    }

    public struct CountryRow: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { code.isEmpty ? name : code }
        public var code: String
        public var count: Int
        public var name: String
    }

    public struct PopularUnwatched: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        /// "Drama · 10 episodes"; nil in a copy kept from before the server sent it.
        public var meta: String?
        public var poster: String
        public var seriesId: Int
        public var title: String
    }

    public struct BiggestNight: Decodable, Sendable, Equatable {
        public var alsoBigText: String?
        public var backdrop: String
        public var backdropColor: String
        public var bingeText: String?
        public var countText: String
        public var dateText: String
        public var logo: String
        public var nightLine: String
        public var range: String
        public var runtimeText: String
        public var seriesId: Int
        public var title: String
    }

    public struct Countries: Decodable, Sendable, Equatable {
        public var items: [CountryRow]
        public var totalCount: Int
    }

    public struct EveryDay: Decodable, Sendable, Equatable {
        public var activeDays: Int
        public var busiestDayText: String?
        public var busiestWeekText: String?
        public var days: [DayCell]
        public var streakText: String?
    }

    public struct Finished: Decodable, Sendable, Equatable {
        public var items: [FinishedItem]
        public var totalCount: Int
    }

    public struct FirstAndLast: Decodable, Sendable, Equatable {
        public var first: Moment?
        public var last: Moment?
    }

    public struct StreakBracket: Decodable, Sendable, Equatable {
        public var endWeek: Int
        public var label: String
        public var startWeek: Int
    }

    public struct Glance: Decodable, Sendable, Equatable {
        public var currentWeekIndex: Int?
        public var headline: String?
        public var peakWeekIndex: Int?
        public var sentence: String
        public var streakBracket: StreakBracket?
        public var tiles: [Tile]
        public var weeklyCounts: [Int]
    }

    public struct NewOrBack: Decodable, Sendable, Equatable {
        public var backCount: Int
        public var backPosters: [Poster]
        public var firstTimeCount: Int
        public var firstTimePosters: [Poster]
    }

    public struct Services: Decodable, Sendable, Equatable {
        public var unused: [UnusedService]
        public var used: [UsedService]
        public var usedCount: Int
    }

    public struct Shows: Decodable, Sendable, Equatable {
        public var items: [ShowRow]
        public var totalCount: Int
    }

    public struct When: Decodable, Sendable, Equatable {
        public var bulkNote: String?
        public var daytimeText: String?
        public var headline: String?
        public var hours: [Int]
        public var nightShareText: String?
        public var weekdays: [Int]
    }

    // Each section decodes on its own (`section`): nil is one that failed on
    // the server or that this build couldn't read, drawn as its failed block.
    // `biggestNight` and `newOrBack` are nil by design too, so a failed one
    // just hides.
    public var biggestNight: BiggestNight?
    public var countries: Countries?
    /// The server couldn't read part of it (`PartialAnswer`).
    public var degraded: Bool
    public var empty: Bool
    public var everyDay: EveryDay?
    public var finished: Finished?
    public var firstAndLast: FirstAndLast?
    public var genres: [GenreRow]?
    public var glance: Glance?
    /// The page's frame (with `year`): the parts that fail the whole answer.
    public var identity: ProfileIdentity
    public var isCurrentYear: Bool
    public var latestNonEmptyYear: Int?
    public var newOrBack: NewOrBack?
    public var popularUnwatched: [PopularUnwatched]?
    public var services: Services?
    /// Nil for a year without a share card.
    public var shareCardPath: String?
    public var shows: Shows?
    public var when: When?
    public var year: Int
    /// The year picker's years; a year that doesn't decode is skipped.
    public var years: [YearSummary]
}

extension ProfileStats: PartialAnswer {}

extension ProfileStats: Decodable {
    private enum CodingKeys: String, CodingKey {
        case biggestNight, countries, degraded, empty, everyDay, finished, firstAndLast, genres, glance,
             identity, isCurrentYear, latestNonEmptyYear, newOrBack, popularUnwatched, services, shareCardPath,
             shows, when, year, years
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        identity = try c.decode(ProfileIdentity.self, forKey: .identity)
        year = try c.decode(Int.self, forKey: .year)
        isCurrentYear = try c.decode(Bool.self, forKey: .isCurrentYear)
        degraded = c.section(Bool.self, forKey: .degraded) ?? false
        empty = c.section(Bool.self, forKey: .empty) ?? false
        shareCardPath = c.section(String.self, forKey: .shareCardPath)
        latestNonEmptyYear = c.section(Int.self, forKey: .latestNonEmptyYear)
        years = c.lossySection([YearSummary].self, forKey: .years) ?? []
        biggestNight = c.section(BiggestNight.self, forKey: .biggestNight)
        countries = c.section(Countries.self, forKey: .countries)
        everyDay = c.section(EveryDay.self, forKey: .everyDay)
        finished = c.section(Finished.self, forKey: .finished)
        firstAndLast = c.section(FirstAndLast.self, forKey: .firstAndLast)
        genres = c.lossySection([GenreRow].self, forKey: .genres)
        glance = c.section(Glance.self, forKey: .glance)
        newOrBack = c.section(NewOrBack.self, forKey: .newOrBack)
        popularUnwatched = c.lossySection([PopularUnwatched].self, forKey: .popularUnwatched)
        services = c.section(Services.self, forKey: .services)
        shows = c.section(Shows.self, forKey: .shows)
        when = c.section(When.self, forKey: .when)
    }
}
