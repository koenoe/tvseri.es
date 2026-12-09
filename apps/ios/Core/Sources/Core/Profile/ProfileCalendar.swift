import Foundation

/// `GET /api/app/u/[username]/calendar`: Public TV calendar for the profile.
public struct ProfileCalendar: Decodable, Sendable, Equatable {
    public struct Month: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { key }
        public var hasHeld: Bool
        public var key: String
        public var label: String
        public var shows: Int
        public var summary: String
        public var year: Int
    }

    public struct Show: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var movedFrom: String?
        public var onWatchlist: Bool
        public var poster: String
        public var provider: ProfileProviderIcon?
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct Ticket: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case episode
            case finale
            case premiere
            case unknown
        }

        public enum Release: String, OpenEnum {
            case fullSeason = "full-season"
            case weekly
            case unknown
        }

        public var id: String { "\(seriesId)-\(season)-\(episode)" }
        public var code: String?
        public var dateText: String
        public var episode: Int
        public var episodesCount: Int
        public var held: Bool
        public var kind: Kind
        public var label: String
        public var note: String?
        public var onWatchlist: Bool
        public var release: Release
        public var season: Int
        public var seriesId: Int
    }

    public struct Day: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { date }
        public var allHeld: Bool
        public var date: String
        public var daysToGo: Int
        public var episodeCount: Int
        public var hasFinale: Bool
        public var hasPremiere: Bool
        public var summary: String
        public var tickets: [Ticket]
    }

    public struct NoDateItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var confidence: Series.NextSeason.Confidence?
        public var estimateCode: String
        public var estimateWords: String
        public var lastAiredText: String?
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct NoDateYet: Decodable, Sendable, Equatable {
        public var listed: [NoDateItem]
        public var renewed: [NoDateItem]
        public var total: Int
    }

    public var days: [Day]
    public var from: String
    public var isOwner: Bool
    public var months: [Month]
    public var noDateYet: NoDateYet
    public var shows: [Show]
    public var summary: String
    public var to: String
    public var today: String
    public var username: String
}
