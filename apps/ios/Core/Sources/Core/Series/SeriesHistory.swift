import Foundation

/// `GET /api/app/series/:id/history`: every regular season's episodes and the
/// member's watch, skip and date records, for Watch History and "I'm up to…".
public struct SeriesHistory: Decodable, Sendable, Equatable {
    public struct EpisodeItem: Decodable, Sendable, Equatable, Identifiable {
        public var airDate: String
        public var airDateText: String
        public var code: String
        public var dateUnknown: Bool
        public var episodeNumber: Int
        public var mark: EpisodeMark
        /// The record as Undo posts it back; nil unless watched.
        public var restore: RestoreWhen?
        public var runtime: Int
        public var source: WatchRecord.Source?
        public var title: String
        public var watchedAt: Int64?

        private enum CodingKeys: String, CodingKey {
            case airDate, airDateText, code, dateUnknown, episodeNumber
            case mark, restore, runtime, source, title, watchedAt
        }

        public init(
            airDate: String,
            airDateText: String,
            code: String,
            dateUnknown: Bool,
            episodeNumber: Int,
            mark: EpisodeMark,
            restore: RestoreWhen? = nil,
            runtime: Int = 0,
            source: WatchRecord.Source? = nil,
            title: String,
            watchedAt: Int64?
        ) {
            self.airDate = airDate
            self.airDateText = airDateText
            self.code = code
            self.dateUnknown = dateUnknown
            self.episodeNumber = episodeNumber
            self.mark = mark
            self.restore = restore
            self.runtime = runtime
            self.source = source
            self.title = title
            self.watchedAt = watchedAt
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            airDate = try c.decode(String.self, forKey: .airDate)
            airDateText = try c.decode(String.self, forKey: .airDateText)
            code = try c.decode(String.self, forKey: .code)
            dateUnknown = try c.decode(Bool.self, forKey: .dateUnknown)
            episodeNumber = try c.decode(Int.self, forKey: .episodeNumber)
            mark = try c.decode(EpisodeMark.self, forKey: .mark)
            restore = try c.decodeIfPresent(RestoreWhen.self, forKey: .restore)
            runtime = try c.decodeIfPresent(Int.self, forKey: .runtime) ?? 0
            source = c.section(WatchRecord.Source.self, forKey: .source)
            title = try c.decode(String.self, forKey: .title)
            watchedAt = try c.decodeIfPresent(Int64.self, forKey: .watchedAt)
        }

        public var id: String { code }

        public var isWatched: Bool {
            mark.isWatched
        }

        public var isAired: Bool {
            mark.isAired
        }

        public var isOpen: Bool {
            mark.isOpen
        }
    }

    public struct SeasonGroup: Decodable, Sendable, Equatable, Identifiable {
        public var airedCount: Int
        public var episodes: [EpisodeItem]
        public var name: String
        public var seasonNumber: Int
        public var skippedCount: Int
        public var watchedCount: Int

        public var id: Int { seasonNumber }

        /// Web's completion rule: at least one watched and nothing aired left open.
        public var allAiredWatched: Bool {
            airedCount > 0 && watchedCount > 0 && (watchedCount + skippedCount) >= airedCount
        }

        /// True when every aired episode in this season is skipped (none watched, none open).
        public var allAiredSkipped: Bool {
            airedCount > 0 && watchedCount == 0 && skippedCount >= airedCount
        }
    }

    public var airedCount: Int
    public var neverAskBefore: Bool
    public var seasons: [SeasonGroup]
    public var watchedCount: Int

    public var skippedCount: Int {
        seasons.filter { $0.seasonNumber > 0 }.reduce(0) { $0 + $1.skippedCount }
    }

    /// Web's whole-series completion rule (`SheetTop.tsx`): watched > 0 and watched + skipped >= aired.
    public var isComplete: Bool {
        airedCount > 0 && watchedCount > 0 && (watchedCount + skippedCount) >= airedCount
    }

    /// True when every aired regular episode is skipped (none watched, none open).
    public var allAiredSkipped: Bool {
        airedCount > 0 && watchedCount == 0 && skippedCount >= airedCount
    }
}

extension Screen where Value == SeriesHistory {
    public static func seriesHistory(_ id: Int) -> Screen {
        Screen(key: "series-\(id)-history", path: "/api/app/series/\(id)/history")
    }
}
