import Foundation

/// `GET /api/app/me/ledger/[id]`: Season ledger for a single series: each
/// season's watched stretches (what lies between two is missing) and the
/// individual open missing episodes in order.
public struct ProfileLedger: Decodable, Sendable, Equatable, Identifiable {
    public struct Run: Decodable, Sendable, Equatable {
        public var from: Int
        public var to: Int
    }

    public struct Season: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { season }
        public var episodeCount: Int
        public var runs: [Run]
        public var season: Int
    }

    public struct Hole: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { "\(season)-\(episode)" }
        public var airDate: String
        public var airDateText: String
        public var code: String
        public var episode: Int
        public var season: Int
    }

    public var id: Int { seriesId }
    public var holes: [Hole]
    public var openCount: Int
    public var poster: String
    public var seasonCount: Int
    public var seasons: [Season]
    public var seriesId: Int
    public var title: String

    /// How the chart draws a season.
    public enum SeasonLook: Sendable, Equatable {
        /// Something in it is missing and unanswered.
        case open
        case settled
        /// It hasn't aired: nothing watched, nothing missing.
        case unaired
    }

    /// `isOpen`: whether a hole is still unanswered (marked nor skipped here
    /// or on any other page).
    public func look(of season: Season, isOpen: (Hole) -> Bool) -> SeasonLook {
        let missing = holes.filter { $0.season == season.season }
        if missing.contains(where: isOpen) { return .open }
        return missing.isEmpty && season.runs.isEmpty ? .unaired : .settled
    }
}
