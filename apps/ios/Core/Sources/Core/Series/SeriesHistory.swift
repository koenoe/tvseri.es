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
        public var source: String?
        public var title: String
        public var watchedAt: Int64?

        public var id: String { code }

        public var isWatched: Bool {
            mark == .watched || mark == .undated
        }

        public var isAired: Bool {
            mark != .unaired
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

        public var allAiredWatched: Bool {
            airedCount > 0 && watchedCount >= airedCount
        }
    }

    public var airedCount: Int
    public var neverAskBefore: Bool
    public var seasons: [SeasonGroup]
    public var watchedCount: Int
}

extension Screen where Value == SeriesHistory {
    public static func seriesHistory(_ id: Int) -> Screen {
        Screen(key: "series-\(id)-history", path: "/api/app/series/\(id)/history")
    }
}
