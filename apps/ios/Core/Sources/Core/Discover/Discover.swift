import Foundation

/// `GET /api/app/discover`: the hub, the same for everyone. The web's ways
/// into every series as lenses of tiles, then the sections under them, in
/// the web's order. A lens, section or tile this build can't draw or open
/// is left out, so a later server never takes Discover down.
public struct Discover: Decodable, Sendable, Equatable {
    public var title: String
    public var subtitle: String
    public var lenses: [Lens]
    public var sections: [Section]

    /// One of Discover's tiles: a lens's grid, the genres.
    public struct Tile: Decodable, Sendable, Equatable, Identifiable {
        public enum Look: String, OpenEnum {
            case backdrop, calm, deck
            case unknown
        }

        /// The backdrop's point kept in frame, 0–1 from the top left.
        public struct Focus: Decodable, Sendable, Equatable {
            public var x: Double
            public var y: Double

            public init(x: Double, y: Double) {
                self.x = x
                self.y = y
            }

            /// The point as a unit point, kept inside the picture.
            public var clamped: Focus {
                Focus(x: min(max(x, 0), 1), y: min(max(y, 0), 1))
            }
        }

        public var focus: Focus
        public var image: String
        /// "1,234 series", "One weekend"; '' when its count couldn't be read.
        public var line: String
        public var lineIcon: AppIcon
        public var look: Look
        public var name: String
        public var posters: [String]
        public var target: LandingTarget
        public var wordmark: Wordmark?

        public var id: LandingTarget { target }

        /// What it draws: a deck without its posters, or a look this build
        /// doesn't know, draws calm (the name alone), never an empty frame.
        public var drawnLook: Look {
            switch look {
            case .backdrop where !image.isEmpty: .backdrop
            case .deck where !posters.isEmpty: .deck
            default: .calm
            }
        }
    }

    /// One way into every series.
    public struct Lens: Decodable, Sendable, Equatable, Identifiable {
        public var id: LandingKind
        public var title: String
        public var description: String
        /// Its read failed: no tiles; the failed grid draws in its place.
        public var failed: Bool
        public var tiles: [Tile]

        private enum CodingKeys: String, CodingKey {
            case id, title, description, failed, tiles
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            id = try c.decode(LandingKind.self, forKey: .id)
            title = try c.decode(String.self, forKey: .title)
            description = try c.decode(String.self, forKey: .description)
            failed = try c.decode(Bool.self, forKey: .failed)
            tiles = try c.decode(Lossy<Tile>.self, forKey: .tiles).elements.filter(\.target.opens)
        }
    }

    /// Today's network Essentials: the network, its logo, the "All" link.
    public struct Essentials: Decodable, Sendable, Equatable {
        /// "All 1,234 series".
        public var all: String
        public var logo: Wordmark?
        public var name: String
        public var target: LandingTarget
    }

    /// A Go deeper card: from a trending series to a theme or network.
    public struct Card: Decodable, Sendable, Equatable, Identifiable {
        public var kindLabel: String
        public var kicker: String
        public var from: String
        public var open: String
        public var shows: [DiscoverShow]
        public var target: LandingTarget?
        public var to: String
        public var why: String

        public var id: String { "\(kindLabel)-\(to)-\(from)" }
    }

    /// A section under the lenses.
    public struct Section: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case essentials, favourites, genre
            case goDeeper = "go-deeper"
            case unknown
        }

        public var cards: [Card]
        public var essentials: Essentials?
        public var failed: Bool
        public var id: String
        public var kind: Kind
        public var shows: [DiscoverShow]
        public var subtitle: String
        public var tiles: [Tile]
        public var title: String

        private enum CodingKeys: String, CodingKey {
            case cards, essentials, failed, id, kind, shows, subtitle, tiles, title
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            // A card with nowhere to go (a creator's: no page in the app) is left out.
            cards = try c.decode(Lossy<Card>.self, forKey: .cards).elements.filter { $0.target?.opens == true }
            essentials = try c.decodeIfPresent(Essentials.self, forKey: .essentials)
            failed = try c.decode(Bool.self, forKey: .failed)
            id = try c.decode(String.self, forKey: .id)
            kind = try c.decode(Kind.self, forKey: .kind)
            shows = try c.decode(Lossy<DiscoverShow>.self, forKey: .shows).elements
            subtitle = try c.decode(String.self, forKey: .subtitle)
            tiles = try c.decode(Lossy<Tile>.self, forKey: .tiles).elements.filter(\.target.opens)
            title = try c.decode(String.self, forKey: .title)
        }

        /// Whether it has something to draw: a failed section keeps its
        /// place; Essentials needs its network; the rest their items.
        var drawable: Bool {
            if failed { return kind != .unknown }
            switch kind {
            case .essentials: return essentials != nil && !shows.isEmpty
            case .favourites: return !shows.isEmpty
            case .goDeeper: return !cards.isEmpty
            case .genre: return !tiles.isEmpty
            case .unknown: return false
            }
        }
    }

    private enum CodingKeys: String, CodingKey {
        case title, subtitle, lenses, sections
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        title = try c.decode(String.self, forKey: .title)
        subtitle = try c.decode(String.self, forKey: .subtitle)
        lenses = try c.decode(Lossy<Lens>.self, forKey: .lenses).elements
            .filter { $0.id != .unknown && ($0.failed || !$0.tiles.isEmpty) }
        sections = try c.decode(Lossy<Section>.self, forKey: .sections).elements.filter(\.drawable)
    }

    /// The lens shown: the one the viewer chose while it's still offered,
    /// else the first.
    public func lens(chosen: LandingKind?) -> Lens? {
        lenses.first { $0.id == chosen } ?? lenses.first
    }
}

extension Screen where Value == Discover {
    public static let discover = Screen(key: "discover", path: "/api/app/discover", access: .public)
}
