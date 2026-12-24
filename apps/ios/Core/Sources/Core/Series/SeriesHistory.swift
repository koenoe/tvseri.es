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
        public var runtime = 0
        public var source: WatchRecord.Source?
        public var title: String
        public var watchedAt: Int64?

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
