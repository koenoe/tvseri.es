/// `GET /api/app/series/:id/seasons/:season`: the season header and the
/// Focus wall by the web's rules: what the viewer hasn't seen first, then the
/// watched group. Signed out there's no Focus and no watched group.
public struct Season: Decodable, Sendable, Equatable {
    public struct Facts: Decodable, Sendable, Equatable {
        /// "All 10 out Dec 18", or the viewer's wait.
        public var binge: String?
        /// "10 episodes", "4 of 10 watched"; '' for a placeholder season.
        public var count: String
        /// "Jun 26, 2024", "Announced", "No date yet".
        public var date: String
        public var last: Last?
        /// "1 skipped".
        public var skipped: String?
    }

    public struct Last: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            /// A time: the season's length or what is left.
            case clock
            /// Complete.
            case eye
            /// The next day or year: the one pink phrase.
            case pink
            case unknown
        }

        public var kind: Kind
        public var text: String

        public init(kind: Kind, text: String) {
            self.kind = kind
            self.text = text
        }
    }

    public struct Focus: Decodable, Sendable, Equatable {
        /// The overview, two lines on the tile.
        public var description: String
        public var episode: EpisodeTile
        /// "6 left in Season 3 · 3h 46m".
        public var left: String
    }

    public struct Fold: Decodable, Sendable, Equatable {
        /// "Show all 24 episodes".
        public var label: String
        /// Open tiles before the fold on a narrow screen.
        public var narrow: Int
        /// Open tiles before the fold wide; nil: wide shows them all.
        public var wide: Int?

        public init(label: String, narrow: Int, wide: Int?) {
            self.label = label
            self.narrow = narrow
            self.wide = wide
        }
    }

    public struct LineEpisode: Decodable, Sendable, Equatable {
        public var episodeNumber: Int
        public var mark: EpisodeMark
        /// Its width weight: the runtime, the season's mean, or 1 each.
        public var weight: Double
    }

    /// A folded run of three or more watched episodes.
    public struct Stack: Decodable, Sendable, Equatable {
        public var episodes: [EpisodeTile]
        /// "4 episodes · Jul 2025".
        public var line: String
        /// "E01–E04 · watched".
        public var title: String
    }

    /// A row of the watched group. A kind this build doesn't know is skipped.
    public enum WatchedItem: Decodable, Sendable, Equatable {
        case episode(EpisodeTile)
        case stack(Stack)

        private enum CodingKeys: String, CodingKey {
            case kind, episode, stack
        }

        private struct UnknownKind: Error {}

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            switch try container.decode(String.self, forKey: .kind) {
            case "episode": self = .episode(try container.decode(EpisodeTile.self, forKey: .episode))
            case "stack": self = .stack(try container.decode(Stack.self, forKey: .stack))
            default: throw UnknownKind()
            }
        }
    }

    public struct Watched: Decodable, Sendable, Equatable {
        /// "6 watched · 1 skipped".
        public var heading: String
        public var items: [WatchedItem]

        private enum CodingKeys: String, CodingKey {
            case heading, items
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            heading = try container.decode(String.self, forKey: .heading)
            items = try container.decode(Lossy<WatchedItem>.self, forKey: .items).elements
        }
    }

    public var facts: Facts
    public var focus: Focus?
    public var fold: Fold?
    /// Every episode in order, for the season line.
    public var line: [LineEpisode]
    /// "Season 3", "Specials".
    public var name: String
    public var number: Int
    /// The open and upcoming episodes after Focus, in order.
    public var open: [EpisodeTile]
    public var watched: Watched?

    /// How many open tiles show before "Show all N episodes"; all of them
    /// once unfolded, or without a fold.
    public func visibleOpen(wide: Bool, unfolded: Bool) -> Int {
        guard let fold, !unfolded else { return open.count }
        let limit = wide ? fold.wide ?? open.count : fold.narrow
        return min(limit, open.count)
    }
}

extension Screen where Value == Season {
    /// The season for everyone: no marks, no Focus, no watched group.
    public static func season(_ number: Int, of series: Int) -> Screen {
        Screen(key: "series-\(series)-season-\(number)", path: "/api/app/series/\(series)/seasons/\(number)", access: .public)
    }

    /// The season with the member's marks: their facts, Focus and watched group.
    public static func memberSeason(_ number: Int, of series: Int) -> Screen {
        Screen(key: "series-\(series)-season-\(number)-me", path: "/api/app/series/\(series)/seasons/\(number)/me")
    }
}
