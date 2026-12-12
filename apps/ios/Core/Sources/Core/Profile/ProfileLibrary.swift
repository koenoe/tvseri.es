import Foundation

/// `GET /api/app/u/[username]/library`: Library shelf grid, counts, sorts,
/// filters, A-Z index, empty-state suggestions, and bulk actions.
public struct ProfileLibrary: Sendable, Equatable {
    public enum Shelf: String, OpenEnum, CaseIterable, Hashable {
        case watching
        case upToDate = "up-to-date"
        case watchlist
        case finished
        case stopped
        case favourites
        case all
        case unknown

        /// The web's shelf order (`LIBRARY_SHELVES`); the Library's menu follows it.
        public static var displayCases: [Shelf] {
            [.watching, .upToDate, .watchlist, .stopped, .finished, .favourites, .all]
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
        case waitingToBinge = "waiting"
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
        /// Undo of a stop: the pref as before. Only the app sends it.
        case unstop
        /// Undo of a Watchlist removal, at each series' own date. Only the app sends it.
        case watchlistAdd = "watchlist-add"
        case watchlistRemove = "watchlist-remove"
        case unknown

        /// The write that puts this one back (the web's `bulk.ts` `INVERSE`);
        /// a re-add takes each series' original date (`BulkWrite.addedAt`).
        public var undo: Self? {
            switch self {
            case .favouritesAdd: .favouritesRemove
            case .favouritesRemove: .favouritesAdd
            case .stop: .unstop
            // Undo of Watching again stops it again, at the same place.
            case .resume, .unstop: .stop
            case .watchlistAdd: .watchlistRemove
            case .watchlistRemove: .watchlistAdd
            case .unknown: nil
            }
        }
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
    /// nil: the shelf counts didn't decode; the chips show without counts,
    /// as the web's do when its summary read fails.
    public var counts: Counts?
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

extension ProfileLibrary: Decodable {
    private enum CodingKeys: String, CodingKey {
        case before, bulkAction, counts, defaultShelf, description, earlierLabel, empty, episodesCount, filter,
             finishedCount, fromLetter, isOwner, items, letters, nextCursor, prevCursor, q, shelf, sort, sorts,
             title, total, username, visitorFilters, watchingFilters, withFilter
    }

    /// The page and its query are the frame and decode strictly; every other
    /// part on its own (`section`), and a tile that doesn't decode is skipped,
    /// so one bad field never blanks the shelf.
    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        before = try c.decode(Int.self, forKey: .before)
        defaultShelf = try c.decode(Shelf.self, forKey: .defaultShelf)
        description = try c.decode(String.self, forKey: .description)
        earlierLabel = try c.decodeIfPresent(String.self, forKey: .earlierLabel)
        episodesCount = try c.decode(Int.self, forKey: .episodesCount)
        filter = try c.decodeIfPresent(WatchingFilter.self, forKey: .filter)
        finishedCount = try c.decode(Int.self, forKey: .finishedCount)
        fromLetter = try c.decodeIfPresent(String.self, forKey: .fromLetter)
        isOwner = try c.decode(Bool.self, forKey: .isOwner)
        nextCursor = try c.decodeIfPresent(String.self, forKey: .nextCursor)
        prevCursor = try c.decodeIfPresent(String.self, forKey: .prevCursor)
        q = try c.decode(String.self, forKey: .q)
        shelf = try c.decode(Shelf.self, forKey: .shelf)
        sort = try c.decode(String.self, forKey: .sort)
        title = try c.decode(String.self, forKey: .title)
        total = try c.decode(Int.self, forKey: .total)
        username = try c.decode(String.self, forKey: .username)
        withFilter = try c.decodeIfPresent(WithFilter.self, forKey: .withFilter)
        // A list that failed is a failed read, never an empty shelf.
        items = try c.lossyList([Tile].self, forKey: .items)
        letters = c.lossySection([String].self, forKey: .letters) ?? []
        sorts = c.lossySection([SortOption].self, forKey: .sorts) ?? []
        counts = c.section(Counts.self, forKey: .counts)
        bulkAction = c.section(BulkAction.self, forKey: .bulkAction)
        empty = c.section(EmptyState.self, forKey: .empty)
        visitorFilters = c.section(VisitorFilters.self, forKey: .visitorFilters)
        watchingFilters = c.section(WatchingFilters.self, forKey: .watchingFilters)
    }
}

/// `POST /api/app/me/library/bulk` response payload.
public struct ProfileBulkResult: Decodable, Sendable, Equatable {
    public var counts: ProfileLibrary.Counts
    /// The series whose write failed. An older server leaves it out, and
    /// then which ones is unknown (`updatedCount` says how many).
    public var failed: [Int]?
    public var updatedCount: Int

    /// The series the write changed, when the answer says which.
    public func done(of seriesIds: [Int]) -> [Int]? {
        guard let failed, updatedCount + failed.count == seriesIds.count else {
            return updatedCount == seriesIds.count ? seriesIds : nil
        }
        let skipped = Set(failed)
        return seriesIds.filter { !skipped.contains($0) }
    }
}
