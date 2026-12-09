import Foundation

/// `GET /api/app/u/[username]/library`: Library shelf grid, counts, sorts,
/// filters, A-Z index, empty-state suggestions, and bulk actions.
public struct ProfileLibrary: Decodable, Sendable, Equatable {
    public enum Shelf: String, OpenEnum, CaseIterable, Hashable {
        case watching
        case upToDate = "up-to-date"
        case watchlist
        case finished
        case stopped
        case favourites
        case all
        case unknown

        public static var displayCases: [Shelf] {
            [.watching, .upToDate, .watchlist, .finished, .stopped, .favourites, .all]
        }

        public var label: String {
            switch self {
            case .watching: "Watching"
            case .upToDate: "Up to date"
            case .watchlist: "Watchlist"
            case .finished: "Finished"
            case .stopped: "Stopped"
            case .favourites: "Favourites"
            case .all: "All series"
            case .unknown: "Library"
            }
        }
    }

    public enum WatchingFilter: String, OpenEnum {
        case waitingToBinge = "waiting-to-binge"
        case snoozed
        case unknown
    }

    public enum WithFilter: String, OpenEnum {
        case new
        case shared
        case unknown
    }

    public enum BulkActionKind: String, OpenEnum, Encodable {
        case favouritesAdd = "favourites-add"
        case favouritesRemove = "favourites-remove"
        case resume
        case stop
        case watchlistRemove = "watchlist-remove"
        case unknown
    }

    public struct Counts: Decodable, Sendable, Equatable {
        public var all: Int
        public var favourites: Int
        public var finished: Int
        public var stopped: Int
        public var upToDate: Int
        public var watching: Int
        public var watchlist: Int

        public func count(for shelf: Shelf) -> Int {
            switch shelf {
            case .all: all
            case .favourites: favourites
            case .finished: finished
            case .stopped: stopped
            case .upToDate: upToDate
            case .watching: watching
            case .watchlist: watchlist
            case .unknown: 0
            }
        }
    }

    public struct TileFact: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case binge
            case ended
            case favourite
            case finished
            case nextEpisode
            case ongoing
            case plain
            case runtime
            case seen
            case snoozed
            case stopped
            case upToDate
            case watching
            case watchlist
            case unknown
        }

        public var bare: Bool
        public var kind: Kind
        public var narrowText: String?
        public var text: String
    }

    public struct VisitorRelation: Decodable, Sendable, Equatable {
        public var canAddWatchlist: Bool
        public var kind: ProfileRelationKind
        public var label: String
        public var onWatchlist: Bool
    }

    public struct Tile: Decodable, Sendable, Equatable, Identifiable {
        public struct ProgressLine: Decodable, Sendable, Equatable {
            public var aired: Double
            public var watched: Double
        }

        public var addedAt: Double
        public var airing: Bool
        public var code: String?
        public var hasAired: Bool
        public var heart: Bool
        public var historySeason: Int
        public var id: Int
        public var initial: String
        public var line: ProgressLine?
        public var meta: [TileFact]
        public var poster: String
        public var slug: String
        public var snoozedUntil: Double?
        public var title: String
        public var undated: Bool
        public var visitorRelation: VisitorRelation?
    }

    public struct Suggestion: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var inFavourites: Bool
        public var onWatchlist: Bool
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct EmptyState: Decodable, Sendable, Equatable {
        public enum SuggestionsKind: String, OpenEnum {
            case favourites
            case pickHero = "pick-hero"
            case popular
            case seen
            case unknown
        }

        public var body: String
        public var suggestions: [Suggestion]
        public var suggestionsKind: SuggestionsKind?
        public var title: String
    }

    public struct BulkAction: Decodable, Sendable, Equatable {
        public var kind: BulkActionKind
        public var label: String
        public var shortLabel: String
    }

    public struct SortOption: Decodable, Sendable, Equatable, Identifiable {
        public var id: String
        public var label: String
    }

    public struct VisitorFilters: Decodable, Sendable, Equatable {
        public var newCount: Int
        public var sharedCount: Int
    }

    public struct WatchingFilters: Decodable, Sendable, Equatable {
        public var all: Int
        public var snoozed: Int
        public var waiting: Int
    }

    public var before: Int
    public var bulkAction: BulkAction?
    public var counts: Counts
    public var defaultShelf: Shelf
    public var description: String
    public var earlierLabel: String?
    public var empty: EmptyState?
    public var episodesCount: Int
    public var filter: WatchingFilter?
    public var finishedCount: Int
    public var fromLetter: String?
    public var isOwner: Bool
    public var items: [Tile]
    public var letters: [String]
    public var nextCursor: String?
    public var prevCursor: String?
    public var q: String
    public var shelf: Shelf
    public var sort: String
    public var sorts: [SortOption]
    public var title: String
    public var total: Int
    public var username: String
    public var visitorFilters: VisitorFilters?
    public var watchingFilters: WatchingFilters?
    public var withFilter: WithFilter?
}

/// `POST /api/app/me/library/bulk` response payload.
public struct ProfileBulkResult: Decodable, Sendable, Equatable {
    public var counts: ProfileLibrary.Counts
    public var updatedCount: Int
}
