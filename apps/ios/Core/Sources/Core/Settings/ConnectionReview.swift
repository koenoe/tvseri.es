import Foundation

/// A sync's review list (the web card's "To review", `ServiceReview`),
/// grouped and worded by the server, page by page
/// (`AppConnectionReviewSchema`). The app counts, merges and words the
/// counts; it decides nothing about what an entry is.
public struct ConnectionReview: Decodable, Sendable, Equatable {
    /// An entry as a fix sends it back
    public struct Entry: Codable, Sendable, Equatable {
        /// A cell as the service's history wrote it: words or a number
        public enum Cell: Codable, Sendable, Equatable {
            case text(String)
            case number(Double)

            public init(from decoder: any Decoder) throws {
                let c = try decoder.singleValueContainer()
                if let number = try? c.decode(Double.self) {
                    self = .number(number)
                } else {
                    self = .text(try c.decode(String.self))
                }
            }

            public func encode(to encoder: any Encoder) throws {
                var c = encoder.singleValueContainer()
                switch self {
                case let .text(text): try c.encode(text)
                case let .number(number): try c.encode(number)
                }
            }
        }

        public struct Row: Codable, Sendable, Equatable {
            public let episode: Cell
            public let season: Cell
            public let title: String
        }

        public let key: String
        /// The row as the list names it ("Kingdom of Dreams: Season 1:
        /// Chapter 1"); the app's own, never sent back
        public let label: String
        public let row: Row
        public let watchedAt: Double

        public init(key: String, label: String, row: Row, watchedAt: Double) {
            self.key = key
            self.label = label
            self.row = row
            self.watchedAt = watchedAt
        }

        private enum CodingKeys: String, CodingKey { case key, label, row, watchedAt }

        public func encode(to encoder: any Encoder) throws {
            var c = encoder.container(keyedBy: CodingKeys.self)
            try c.encode(key, forKey: .key)
            try c.encode(row, forKey: .row)
            try c.encode(watchedAt, forKey: .watchedAt)
        }
    }

    /// A chip that picks: its label and the fix's toast name
    public struct SeriesChip: Decodable, Sendable, Equatable, Identifiable {
        public let id: Int
        public let label: String
        public let toast: String
    }

    public struct EpisodeChip: Decodable, Sendable, Equatable, Identifiable {
        public let episodeNumber: Int
        public let label: String
        public let seasonNumber: Int
        public let toast: String
        public var id: String { "\(seasonNumber)-\(episodeNumber)" }
    }

    /// What a fix sends: a series, or one of its episodes
    public enum Pick: Encodable, Sendable, Equatable {
        case series(id: Int)
        case episode(seriesId: Int, season: Int, episode: Int)

        private enum CodingKeys: String, CodingKey {
            case episodeNumber, kind, seasonNumber, seriesId
        }

        public func encode(to encoder: any Encoder) throws {
            var c = encoder.container(keyedBy: CodingKeys.self)
            switch self {
            case let .series(id):
                try c.encode("series", forKey: .kind)
                try c.encode(id, forKey: .seriesId)
            case let .episode(seriesId, season, episode):
                try c.encode("episode", forKey: .kind)
                try c.encode(seriesId, forKey: .seriesId)
                try c.encode(season, forKey: .seasonNumber)
                try c.encode(episode, forKey: .episodeNumber)
            }
        }
    }

    /// What an item asks
    public enum Ask: Decodable, Sendable, Equatable {
        /// Which series? Its candidates as chips
        case series(prompt: String, candidates: [SeriesChip])
        /// An episode not found: the series' episodes behind Search manually
        case episode(prompt: String, seriesId: Int, episodes: [EpisodeChip])
        /// Search manually alone (series only)
        case search
        /// A suggestion's Mark watched, the episode already known
        case mark(markLabel: String, skipLabel: String, toast: String, pick: Pick)
        /// A kind this build doesn't know: Skip only
        case unknown

        private enum CodingKeys: String, CodingKey {
            case candidates, episodes, kind, markLabel, pick, prompt, seriesId, skipLabel, toast
        }

        private struct MarkPick: Decodable {
            let episodeNumber: Int
            let seasonNumber: Int
            let seriesId: Int
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            switch try c.decode(String.self, forKey: .kind) {
            case "series":
                self = .series(prompt: try c.decode(String.self, forKey: .prompt), candidates: try c.decode([SeriesChip].self, forKey: .candidates))
            case "episode":
                self = .episode(
                    prompt: try c.decode(String.self, forKey: .prompt),
                    seriesId: try c.decode(Int.self, forKey: .seriesId),
                    episodes: try c.decode([EpisodeChip].self, forKey: .episodes)
                )
            case "search":
                self = .search
            case "mark":
                let pick = try c.decode(MarkPick.self, forKey: .pick)
                self = .mark(
                    markLabel: try c.decode(String.self, forKey: .markLabel),
                    skipLabel: try c.decode(String.self, forKey: .skipLabel),
                    toast: try c.decode(String.self, forKey: .toast),
                    pick: .episode(seriesId: pick.seriesId, season: pick.seasonNumber, episode: pick.episodeNumber)
                )
            default:
                self = .unknown
            }
        }
    }

    public struct Item: Decodable, Sendable, Equatable, Identifiable {
        public var ask: Ask
        public var entries: [Entry]
        public let key: String
        /// The title as written, for the search box
        public var query: String
        public var title: String
        public var why: String
        public var id: String { key }

        public init(ask: Ask, entries: [Entry], key: String, query: String, title: String, why: String) {
            self.ask = ask
            self.entries = entries
            self.key = key
            self.query = query
            self.title = title
            self.why = why
        }
    }

    public struct Group: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case ambiguous
            case notFound = "not-found"
            case looksWatched = "looks-watched"
            case unknown
        }

        public struct SkipAll: Decodable, Sendable, Equatable {
            public let confirm: String
            public let label: String
            public let question: String
        }

        public let id: Kind
        public internal(set) var items: [Item]
        public let name: String
        public let skipAll: SkipAll
        public let what: String

        init(id: Kind, items: [Item], name: String, skipAll: SkipAll, what: String) {
            self.id = id
            self.items = items
            self.name = name
            self.skipAll = skipAll
            self.what = what
        }
    }

    /// `GET …/review?cursor=`: the next page
    public struct Page: Decodable, Sendable, Equatable {
        public let groups: [Group]
        public let nextCursor: String?
        /// The page's entry keys in the list's order
        public let order: [String]
    }

    public struct Words: Decodable, Sendable, Equatable {
        public struct Search: Decodable, Sendable, Equatable {
            public let failed: String
            public let found: String
            public let none: String
            public let placeholder: String
            public let searching: String
        }

        public let item: String
        public let items: String
        public let markWatched: String
        public let search: Search
        public let searchManually: String
        public let showMore: String
        /// "Show {n} more"
        public let showNext: String
        public let skip: String
        public let skipAll: String
    }

    public var count: Int
    /// The entries in the order they arrived, the groups drawn from them
    var list: ReviewList
    public var nextCursor: String?
    public let overflow: String?
    public let title: String
    public let words: Words

    public var groups: [Group] { list.groups }

    /// The groups with their first `count` entries over them all, in order;
    /// one left with none isn't there
    public func groups(first count: Int) -> [Group] {
        var room = count
        return groups.compactMap { group in
            var next = group
            next.items = Array(group.items.prefix(room))
            room -= next.items.count
            return next.items.isEmpty ? nil : next
        }
    }

    private enum CodingKeys: String, CodingKey {
        case count, groups, nextCursor, order, overflow, title, words
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        count = try c.decode(Int.self, forKey: .count)
        list = ReviewList(groups: try c.decode([Group].self, forKey: .groups), order: try c.decode([String].self, forKey: .order))
        nextCursor = try c.decodeIfPresent(String.self, forKey: .nextCursor)
        overflow = try c.decodeIfPresent(String.self, forKey: .overflow)
        title = try c.decode(String.self, forKey: .title)
        words = try c.decode(Words.self, forKey: .words)
    }

    /// The server's count less what was closed at the tap
    public var shownCount: Int {
        max(0, count - list.hidden.intersection(list.keys).count)
    }

    /// An item's count: "1 entry", "3 entries"
    public func itemCount(_ item: Item) -> String {
        (item.entries.count == 1 ? words.item : words.items).replacing("{n}", with: "\(item.entries.count)")
    }

    /// The entries the list holds now
    public var loaded: Int {
        groups.reduce(0) { $0 + $1.items.reduce(0) { $0 + $1.entries.count } }
    }

    /// Show more stays while the server holds more than the list
    public var hasMore: Bool { shownCount > loaded }

    /// Nothing left to list or tell
    public var isEmpty: Bool { loaded == 0 && shownCount == 0 && overflow == nil }
}
