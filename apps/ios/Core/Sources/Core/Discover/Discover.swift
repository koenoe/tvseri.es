import Foundation

/// `GET /api/app/discover?region=`: the hub as the web draws it
/// (`discover/page.tsx`), the same for everyone in a region. Its name and
/// line, the region's line and the day the rows were picked, then its
/// sections in the web's order. A section, tile or card this build can't
/// draw or open is left out, so a later server never takes Discover down.
public struct Discover: Decodable, Sendable, Equatable {
    public var title: String
    public var subtitle: String
    /// "Streaming in the United Kingdom".
    public var region: String
    /// "Updated Dec 10"; '' when the day's rows couldn't be read.
    public var updated: String
    public var sections: [Section]

    /// One of the hub's doors (the web's `HubTileView`).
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
        /// "1,234 series", "6 to 10 hours"; '' when its count couldn't be read.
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

    /// A line the web words per width: below 768 and from it.
    public struct Line: Decodable, Sendable, Equatable {
        public var phone: String
        public var wide: String

        public func text(wide isWide: Bool) -> String { isWide ? wide : phone }
    }

    /// A Duration door on its ruler: `range` labels the ruler over it;
    /// `apart` is the ended series, past a hairline. `width` is its width on
    /// a phone and up to 1024 (pt); `grow` its share of the row above that.
    public struct DurationCell: Decodable, Sendable, Equatable, Identifiable {
        public var apart: Bool
        public var grow: Double?
        public var range: String
        public var tile: Tile
        public var width: Double

        public var id: LandingTarget { tile.target }
    }

    /// Decade's doors, oldest first, with a phone's era labels and the
    /// wider screens' year axis.
    public struct Decade: Decodable, Sendable, Equatable {
        public var axis: [String]
        public var cells: [DecadeCell]
        /// At the phone ruler's far end.
        public var now: String

        private enum CodingKeys: String, CodingKey { case axis, cells, now }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            axis = try c.decode([String].self, forKey: .axis)
            cells = try c.decode(Lossy<DecadeCell>.self, forKey: .cells).elements.filter(\.tile.target.opens)
            now = try c.decode(String.self, forKey: .now)
        }
    }

    /// A decade's door: `era` labels a phone's ruler; `big` is the newest
    /// (wider on a phone, the tall third column from 768).
    public struct DecadeCell: Decodable, Sendable, Equatable, Identifiable {
        public var big: Bool
        public var era: String
        public var tile: Tile
        public var width: Double

        public var id: LandingTarget { tile.target }
    }

    /// Country or Language: its doors and its index ("All countries").
    public struct WhereHalf: Decodable, Sendable, Equatable, Identifiable {
        public var all: LandingChip
        public var icon: AppIcon
        public var tiles: [Tile]
        public var title: String

        public var id: String { title }

        private enum CodingKeys: String, CodingKey { case all, icon, tiles, title }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            all = try c.decode(LandingChip.self, forKey: .all)
            icon = try c.decode(AppIcon.self, forKey: .icon)
            tiles = try c.decode(Lossy<Tile>.self, forKey: .tiles).elements.filter(\.target.opens)
            title = try c.decode(String.self, forKey: .title)
        }
    }

    /// Today's network Essentials, opening Network.
    public struct Essentials: Decodable, Sendable, Equatable {
        /// A phone's row: "All 86 AMC series".
        public var all: String
        public var kicker: String
        public var logo: Wordmark?
        public var name: String
        /// The pill from 768: "All 86 series".
        public var pill: String
        public var shows: [DiscoverShow]
        public var target: LandingTarget
        public var title: String
    }

    /// Network: the header's "All", today's Essentials (failing alone),
    /// the networks and, from 768, All networks as the last tile.
    public struct Network: Decodable, Sendable, Equatable {
        public var all: LandingChip
        public var essentials: Essentials?
        public var essentialsFailed: Bool
        public var more: Tile?
        public var tiles: [Tile]

        private enum CodingKeys: String, CodingKey { case all, essentials, essentialsFailed, more, tiles }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            all = try c.decode(LandingChip.self, forKey: .all)
            essentials = try? c.decodeIfPresent(Essentials.self, forKey: .essentials)
            essentialsFailed = try c.decode(Bool.self, forKey: .essentialsFailed)
            more = (try? c.decodeIfPresent(Tile.self, forKey: .more)).flatMap { $0 }.flatMap { $0.target.opens ? $0 : nil }
            tiles = try c.decode(Lossy<Tile>.self, forKey: .tiles).elements.filter(\.target.opens)
        }
    }

    /// The genres and the web's two packings of them: rows whose tiles'
    /// widths follow √(series count), one scale for all.
    public struct Genre: Decodable, Sendable, Equatable {
        public struct Place: Decodable, Sendable, Equatable {
            /// The name's least room (pt).
            public var min: Double
            public var slug: String
            /// Its share of the row.
            public var weight: Double
        }

        public struct Rows: Decodable, Sendable, Equatable {
            public var phone: [[Place]]
            public var wide: [[Place]]
        }

        /// A tile in its row.
        public struct Packed: Sendable, Equatable, Identifiable {
            public var tile: Tile
            public var place: Place

            public var id: LandingTarget { tile.target }
        }

        public var note: String
        public var rows: Rows
        public var tiles: [Tile]

        private enum CodingKeys: String, CodingKey { case note, rows, tiles }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            note = try c.decode(String.self, forKey: .note)
            rows = try c.decode(Rows.self, forKey: .rows)
            tiles = try c.decode(Lossy<Tile>.self, forKey: .tiles).elements.filter(\.target.opens)
        }

        /// The rows for a phone or from 768, each tile matched to its genre
        /// (a place without its tile is left out, an empty row too).
        public func packed(wide: Bool) -> [[Packed]] {
            let bySlug = Dictionary(tiles.compactMap { tile in tile.target.slug.map { ($0, tile) } }, uniquingKeysWith: { first, _ in first })
            return (wide ? rows.wide : rows.phone)
                .map { row in row.compactMap { place in bySlug[place.slug].map { Packed(tile: $0, place: place) } } }
                .filter { !$0.isEmpty }
        }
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

    /// One of the hub's sections: its name and line, and its body.
    public struct Section: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case decade, duration, favourites, genre, network, theme, `where`
            case goDeeper = "go-deeper"
            case unknown
        }

        public enum Body: Sendable, Equatable {
            case duration([DurationCell])
            /// Ranked in order, 1 first.
            case favourites([DiscoverShow])
            case goDeeper([Card])
            case decade(Decade)
            case `where`([WhereHalf])
            case network(Network)
            /// The first the big one.
            case theme([Tile])
            case genre(Genre)
            /// A failed section of an object payload, or a kind this build
            /// doesn't know.
            case none
        }

        public var kind: Kind
        public var id: String
        public var title: String
        public var description: Line
        public var descriptionIcon: AppIcon?
        public var failed: Bool
        public var body: Body

        private enum CodingKeys: String, CodingKey {
            case cards, decade, description, descriptionIcon, duration, failed, genre, id, kind, network, shows, tiles, title, `where`
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            kind = try c.decode(Kind.self, forKey: .kind)
            id = try c.decode(String.self, forKey: .id)
            title = try c.decode(String.self, forKey: .title)
            description = try c.decode(Line.self, forKey: .description)
            descriptionIcon = try c.decodeIfPresent(AppIcon.self, forKey: .descriptionIcon)
            failed = try c.decode(Bool.self, forKey: .failed)
            func tiles(_ key: CodingKeys) throws -> [Tile] {
                try c.decodeIfPresent(Lossy<Tile>.self, forKey: key)?.elements.filter(\.target.opens) ?? []
            }
            switch kind {
            case .duration:
                body = .duration(try c.decodeIfPresent(Lossy<DurationCell>.self, forKey: .duration)?.elements.filter(\.tile.target.opens) ?? [])
            case .favourites:
                body = .favourites(try c.decodeIfPresent(Lossy<DiscoverShow>.self, forKey: .shows)?.elements ?? [])
            case .goDeeper:
                // A card with nowhere to go (a creator's: no page in the app) is left out.
                body = .goDeeper(try c.decodeIfPresent(Lossy<Card>.self, forKey: .cards)?.elements.filter { $0.target?.opens == true } ?? [])
            case .decade:
                body = try c.decodeIfPresent(Decade.self, forKey: .decade).map(Body.decade) ?? .none
            case .where:
                body = .where(try c.decodeIfPresent(Lossy<WhereHalf>.self, forKey: .where)?.elements ?? [])
            case .network:
                body = try c.decodeIfPresent(Network.self, forKey: .network).map(Body.network) ?? .none
            case .theme:
                body = .theme(try tiles(.tiles))
            case .genre:
                body = try c.decodeIfPresent(Genre.self, forKey: .genre).map(Body.genre) ?? .none
            case .unknown:
                body = .none
            }
        }

        /// Every door it draws, for prefetching and the tests.
        public var tiles: [Tile] {
            switch body {
            case let .duration(cells): cells.map(\.tile)
            case let .decade(decade): decade.cells.map(\.tile)
            case let .where(halves): halves.flatMap(\.tiles)
            case let .network(network): network.tiles + (network.more.map { [$0] } ?? [])
            case let .theme(tiles): tiles
            case let .genre(genre): genre.tiles
            case .favourites, .goDeeper, .none: []
            }
        }

        /// Whether it has something to draw: a failed section of a known
        /// kind keeps its place; the rest need their items.
        var drawable: Bool {
            if kind == .unknown { return false }
            if failed { return true }
            switch body {
            case let .duration(cells): return !cells.isEmpty
            case let .favourites(shows): return !shows.isEmpty
            case let .goDeeper(cards): return !cards.isEmpty
            case let .decade(decade): return !decade.cells.isEmpty
            case let .where(halves): return !halves.isEmpty
            case let .network(network): return !network.tiles.isEmpty || network.essentials != nil || network.essentialsFailed
            case let .theme(tiles): return !tiles.isEmpty
            case let .genre(genre): return !genre.tiles.isEmpty
            case .none: return false
            }
        }
    }

    private enum CodingKeys: String, CodingKey {
        case title, subtitle, region, updated, sections
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        title = try c.decode(String.self, forKey: .title)
        subtitle = try c.decode(String.self, forKey: .subtitle)
        region = try c.decodeIfPresent(String.self, forKey: .region) ?? ""
        updated = try c.decodeIfPresent(String.self, forKey: .updated) ?? ""
        sections = try c.decode(Lossy<Section>.self, forKey: .sections).elements.filter(\.drawable)
    }
}

extension Screen where Value == Discover {
    /// The hub for the device's region, which words its line ("Streaming in
    /// the United Kingdom"), as the series page's read names it.
    public static func discover(region: String = Locale.appRegion) -> Screen {
        let code = Locale.regionCode(region)
        return Screen(key: "discover-\(code)", path: "/api/app/discover", access: .public, query: ["region": code])
    }
}
