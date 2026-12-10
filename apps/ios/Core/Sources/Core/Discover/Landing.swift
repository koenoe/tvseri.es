import Foundation

/// `GET /api/app/discover/[kind]/[slug]`: a Discover landing, the same for
/// everyone: its ground and what it draws on it (a genre's glow, a
/// network's wash, a country's dot map), its hero, its sections in the
/// web's order and the card it ends on. A section this build can't draw is
/// left out.
public struct Landing: Decodable, Sendable, Equatable {
    public var kind: LandingKind
    public var slug: String
    /// `#rrggbb`: the page's ground.
    public var ground: String
    public var glow: Glow?
    public var wash: Wash?
    public var dotMap: DotMap?
    public var hero: Hero
    public var sections: [Section]
    public var end: End

    /// Words the web writes per width: below 768 and from it; '' where that
    /// width draws none.
    public struct PerWidth: Decodable, Sendable, Equatable {
        public var phone: String
        public var wide: String

        public init(phone: String, wide: String) {
            self.phone = phone
            self.wide = wide
        }

        public init(_ both: String) {
            self.init(phone: both, wide: both)
        }

        public func text(wide isWide: Bool) -> String { isWide ? wide : phone }
    }

    /// A meta line's item, worded per width.
    public struct MetaItem: Decodable, Sendable, Equatable {
        public var icon: AppIcon
        public var text: PerWidth
    }

    public struct End: Decodable, Sendable, Equatable {
        public var line: String
        public var title: PerWidth
    }

    /// A genre hero's glow, open wide only: one radial gradient in `colour`,
    /// `strength` at its centre, gone `fade`% of the way out; an ellipse
    /// `width` × `height`% of its box centred at `x`/`y`%. The box: the
    /// window's width, from 80 above the hero to its foot.
    public struct Glow: Decodable, Sendable, Equatable {
        public var colour: String
        public var fade: Double
        public var height: Double
        public var strength: Double
        public var width: Double
        public var x: Double
        public var y: Double
    }

    /// A network's wash behind its hero: one radial gradient in `colour`,
    /// from the page's top, 1000 down, the window's width.
    public struct Wash: Decodable, Sendable, Equatable {
        public struct Ellipse: Decodable, Sendable, Equatable {
            public var height: Double
            public var width: Double
            /// Its centre, % across the top edge.
            public var x: Double
        }

        public var colour: String
        public var fade: Double
        public var phone: Ellipse
        public var strength: Double
        public var wide: Ellipse
    }

    /// A country's dot map: the world in a window with the country lit.
    public struct DotMap: Decodable, Sendable, Equatable {
        public struct Window: Decodable, Sendable, Equatable {
            public enum Cell: UInt8, Sendable {
                case sea = 0, rest = 1, own = 2
            }

            public var cols: Int
            public var rows: Int
            public var pitch: Double
            /// Row by row, `cols` × `rows`.
            public var cells: [Cell]

            private enum CodingKeys: String, CodingKey { case cells, cols, pitch, rows }

            public init(from decoder: any Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                cols = try c.decode(Int.self, forKey: .cols)
                rows = try c.decode(Int.self, forKey: .rows)
                pitch = try c.decode(Double.self, forKey: .pitch)
                let text = try c.decode(String.self, forKey: .cells)
                guard let runs = Data(base64Encoded: text), let cells = Self.decodeRuns(runs, count: cols * rows) else {
                    throw DecodingError.dataCorruptedError(forKey: .cells, in: c, debugDescription: "cells aren't the window's runs")
                }
                self.cells = cells
            }

            /// Per run its value (one byte), then its length as an unsigned
            /// LEB128 varint; the runs fill the window exactly.
            static func decodeRuns(_ data: Data, count: Int) -> [Cell]? {
                var cells: [Cell] = []
                cells.reserveCapacity(count)
                var index = data.startIndex
                while index < data.endIndex {
                    guard let cell = Cell(rawValue: data[index]) else { return nil }
                    index += 1
                    var length = 0
                    var shift = 0
                    while true {
                        guard index < data.endIndex, shift < 35 else { return nil }
                        let byte = data[index]
                        index += 1
                        length |= Int(byte & 0x7F) << shift
                        if byte & 0x80 == 0 { break }
                        shift += 7
                    }
                    // Checked before it is drawn out: a corrupt length
                    // would otherwise ask for billions of cells.
                    guard length <= count - cells.count else { return nil }
                    cells.append(contentsOf: repeatElement(cell, count: length))
                }
                return cells.count == count ? cells : nil
            }
        }

        public var phone: Window
        public var wide: Window
    }

    /// A Theme or Network hero's recommendation tile.
    public struct Spotlight: Decodable, Sendable, Equatable {
        public var backdrop: String
        public var id: Int
        public var kicker: String
        public var logo: String
        public var logoRatio: Double?
        /// Year, seasons, genre: drawn open wide only.
        public var meta: [DiscoverMetaItem]
        public var reason: String
        /// "4 seasons": the Watchlist / Seen it control's Finished.
        public var seasons: String
        public var title: String
    }

    public struct Fact: Decodable, Sendable, Equatable {
        public var caption: String
        public var value: String
    }

    /// A network's logo in its name's place.
    public struct Logo: Decodable, Sendable, Equatable {
        public var ratio: Double
        public var silhouette: Bool
        public var src: String
        /// Its own colours (Netflix red), drawn 64 tall in the 72 box open wide.
        public var keepColours: Bool
    }

    /// A language's script switch: the titles as written, romanised, in English.
    public struct Scripts: Decodable, Sendable, Equatable {
        public enum Key: String, OpenEnum {
            case english, native, romanized
            case unknown
        }

        public struct Tab: Decodable, Sendable, Equatable, Identifiable {
            public var key: Key
            public var label: String
            /// BCP 47 ("ja", "ja-Latn"); '' for English.
            public var lang: String

            public var id: String { key.rawValue }
        }

        public var label: String
        public var tabs: [Tab]

        private enum CodingKeys: String, CodingKey { case label, tabs }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            label = try c.decode(String.self, forKey: .label)
            tabs = try c.decode(Lossy<Tab>.self, forKey: .tabs).elements.filter { $0.key != .unknown }
        }
    }

    public struct NativeName: Decodable, Sendable, Equatable {
        public var lang: String
        public var text: String
    }

    public struct Hero: Decodable, Sendable, Equatable {
        /// Over the chips, open wide only; '' for none.
        public var chipsHeading: String
        public var chips: [LandingChip]
        /// "Genres"; '' where the kind has none.
        public var crumb: String
        /// The hub section the crumb opens when it isn't an index
        /// ("duration": Discover's Duration section); '' else.
        public var crumbHub: String
        public var crumbTarget: LandingTarget?
        public var facts: [Fact]
        public var line: PerWidth
        public var logo: Logo?
        public var meta: [MetaItem]
        public var nativeName: NativeName?
        public var scripts: Scripts?
        public var spotlight: Spotlight?
        /// The Spotlight's read failed (a theme's or network's): the failed
        /// card in the tile's place. False in answers from before the field.
        public var spotlightFailed: Bool
        public var title: String
        /// The title's language where it isn't English ("ja"); '' else.
        public var titleLang: String

        private enum CodingKeys: String, CodingKey {
            case chipsHeading, chips, crumb, crumbHub, crumbTarget, facts, line, logo, meta, nativeName, scripts, spotlight, spotlightFailed, title, titleLang
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            chipsHeading = try c.decode(String.self, forKey: .chipsHeading)
            chips = try c.decode(Lossy<LandingChip>.self, forKey: .chips).elements.opening
            crumb = try c.decode(String.self, forKey: .crumb)
            crumbHub = try c.decodeIfPresent(String.self, forKey: .crumbHub) ?? ""
            crumbTarget = try c.decodeIfPresent(LandingTarget.self, forKey: .crumbTarget).flatMap { $0.opens ? $0 : nil }
            facts = try c.decode([Fact].self, forKey: .facts)
            line = try c.decode(PerWidth.self, forKey: .line)
            logo = try? c.decodeIfPresent(Logo.self, forKey: .logo)
            meta = try c.decode(Lossy<MetaItem>.self, forKey: .meta).elements
            nativeName = try? c.decodeIfPresent(NativeName.self, forKey: .nativeName)
            scripts = (try? c.decodeIfPresent(Scripts.self, forKey: .scripts)).flatMap { $0 }.flatMap { $0.tabs.count > 1 ? $0 : nil }
            spotlight = try? c.decodeIfPresent(Spotlight.self, forKey: .spotlight)
            spotlightFailed = (try? c.decodeIfPresent(Bool.self, forKey: .spotlightFailed)) ?? false
            title = try c.decode(String.self, forKey: .title)
            titleLang = try c.decodeIfPresent(String.self, forKey: .titleLang) ?? ""
        }
    }

    /// A series in a landing's row, switch or grid: a length's grid writes
    /// its runtime under the title ("7h 39m"; '' elsewhere).
    public struct Show: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        public var poster: String
        public var title: String
        public var year: String
        public var runtime: String
    }

    public struct StartPick: Decodable, Sendable, Equatable, Identifiable {
        public var kicker: String
        public var meta: [MetaItem]
        public var show: DiscoverShow
        /// The line under the facts ("4 episodes, 4h 8m in all").
        public var why: String

        public var id: Int { show.id }
    }

    public struct RankedItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        public var network: String
        public var rank: Int
        public var title: String
        public var year: String
    }

    public struct Tab: Decodable, Sendable, Equatable, Identifiable {
        public var key: String
        public var name: String
        public var shows: [Show]

        public var id: String { key }
    }

    /// One of a decade's most-rated series: a treemap tile open wide at
    /// `cell` (% of the map), a ranked row with its vote bar closed.
    public struct LandscapeItem: Decodable, Sendable, Equatable, Identifiable {
        public struct Cell: Decodable, Sendable, Equatable {
            public var height: Double
            public var left: Double
            public var top: Double
            /// The tile is big enough for "24,000 votes" under its title.
            public var votesLine: Bool
            public var width: Double
        }

        public var backdrop: String
        /// Its bar, % of the first's.
        public var bar: Double
        public var cell: Cell
        public var id: Int
        public var kicker: String
        public var meta: [DiscoverMetaItem]
        public var reason: String
        public var seasons: String
        public var title: String
        /// "24,000".
        public var votes: String
    }

    /// A language's title-wall card: its rule's colour, the lines per
    /// script, the meta at its foot.
    public struct TitleCard: Decodable, Sendable, Equatable, Identifiable {
        public struct Lines: Decodable, Sendable, Equatable {
            public var lang: String
            public var other: String
            public var otherLang: String
            public var title: String
        }

        public struct Titles: Decodable, Sendable, Equatable {
            public var english: Lines
            public var native: Lines
            public var romanized: Lines
        }

        public var colour: String
        public var id: Int
        public var meta: [MetaItem]
        public var titles: Titles

        public func lines(_ script: Scripts.Key?) -> Lines {
            switch script {
            case .romanized: titles.romanized
            case .english: titles.english
            default: titles.native
            }
        }
    }

    /// A row below a switch, as the web plans it: for each switch above's
    /// pressed tab, its `drops` leave out the series that tab draws; then
    /// the first `limit` of `candidates`; under three, the row steps aside.
    public struct NeverRepeat: Decodable, Sendable, Equatable {
        public struct Drop: Decodable, Sendable, Equatable {
            public var ids: [Int]
            public var `switch`: String
            public var tab: String
        }

        public var candidates: [Show]
        public var drops: [Drop]
        public var limit: Int

        /// The row's series for the pressed tab of each switch (its id → the
        /// tab's key; a switch left out is on its first tab).
        public func shows(pressed: [String: String], firstTabs: [String: String]) -> [Show] {
            var dropped = Set<Int>()
            for drop in drops where (pressed[drop.switch] ?? firstTabs[drop.switch]) == drop.tab {
                dropped.formUnion(drop.ids)
            }
            let shows = Array(candidates.filter { !dropped.contains($0.id) }.prefix(limit))
            return shows.count < 3 ? [] : shows
        }
    }

    public struct Section: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case grid, landscape, ranked, row, start, `switch`, wall
            case unknown
        }

        public var cards: [TitleCard]
        public var failed: Bool
        public var icon: AppIcon?
        public var id: String
        public var kind: Kind
        public var landscape: [LandscapeItem]
        public var neverRepeat: NeverRepeat?
        public var nextCursor: String?
        public var picks: [StartPick]
        public var ranked: [RankedItem]
        public var shows: [Show]
        public var subtitle: String
        public var switchLabel: String
        public var tabs: [Tab]
        /// A grid's and a landscape's is only their label (no heading drawn).
        public var title: PerWidth

        private enum CodingKeys: String, CodingKey {
            case cards, failed, icon, id, kind, landscape, neverRepeat, nextCursor, picks, ranked, shows, subtitle, switchLabel, tabs, title
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            cards = try c.decodeIfPresent(Lossy<TitleCard>.self, forKey: .cards)?.elements ?? []
            failed = try c.decode(Bool.self, forKey: .failed)
            icon = try c.decodeIfPresent(AppIcon.self, forKey: .icon)
            id = try c.decode(String.self, forKey: .id)
            kind = try c.decode(Kind.self, forKey: .kind)
            landscape = try c.decodeIfPresent(Lossy<LandscapeItem>.self, forKey: .landscape)?.elements ?? []
            neverRepeat = try? c.decodeIfPresent(NeverRepeat.self, forKey: .neverRepeat)
            nextCursor = try c.decodeIfPresent(String.self, forKey: .nextCursor)
            picks = try c.decode(Lossy<StartPick>.self, forKey: .picks).elements
            ranked = try c.decode(Lossy<RankedItem>.self, forKey: .ranked).elements
            shows = try c.decode(Lossy<Show>.self, forKey: .shows).elements
            subtitle = try c.decode(String.self, forKey: .subtitle)
            switchLabel = try c.decode(String.self, forKey: .switchLabel)
            tabs = try c.decode(Lossy<Tab>.self, forKey: .tabs).elements.filter { !$0.shows.isEmpty }
            title = try c.decode(PerWidth.self, forKey: .title)
        }

        /// Whether it has something to draw: a failed section keeps its
        /// place, the rest need their items. A row under a switch may be
        /// empty on its first tabs and fill on another.
        var drawable: Bool {
            if failed { return kind != .unknown }
            switch kind {
            case .grid: return !shows.isEmpty
            case .row: return !shows.isEmpty || neverRepeat != nil
            case .ranked: return !ranked.isEmpty
            case .start: return !picks.isEmpty
            case .switch: return !tabs.isEmpty
            case .landscape: return !landscape.isEmpty
            case .wall: return !cards.isEmpty
            case .unknown: return false
            }
        }

        /// A switch's shown tab: the chosen one while it's still offered,
        /// else the first.
        public func tab(chosen: String?) -> Tab? {
            tabs.first { $0.key == chosen } ?? tabs.first
        }
    }

    private enum CodingKeys: String, CodingKey {
        case kind, slug, ground, glow, wash, dotMap, hero, sections, end
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        kind = try c.decode(LandingKind.self, forKey: .kind)
        slug = try c.decode(String.self, forKey: .slug)
        ground = try c.decode(String.self, forKey: .ground)
        // Decoration: one this build can't read is left off, never the page.
        glow = (try? c.decodeIfPresent(Glow.self, forKey: .glow)).flatMap { $0 }
        wash = (try? c.decodeIfPresent(Wash.self, forKey: .wash)).flatMap { $0 }
        dotMap = (try? c.decodeIfPresent(DotMap.self, forKey: .dotMap)).flatMap { $0 }
        hero = try c.decode(Hero.self, forKey: .hero)
        sections = try c.decode(Lossy<Section>.self, forKey: .sections).elements.filter(\.drawable)
        end = try c.decode(End.self, forKey: .end)
    }

    /// The first tab of every switch, by the switch's id: what the rows
    /// under them plan for before a press.
    public var firstTabs: [String: String] {
        Dictionary(sections.compactMap { section in
            section.kind == .switch ? section.tabs.first.map { (section.id, $0.key) } : nil
        }, uniquingKeysWith: { first, _ in first })
    }
}

/// `GET /api/app/discover/duration/[slug]/more?cursor=`: a length's grid
/// read on.
public struct LandingMore: Decodable, Sendable, Equatable {
    public var nextCursor: String?
    public var shows: [Landing.Show]

    private enum CodingKeys: String, CodingKey { case nextCursor, shows }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        nextCursor = try c.decodeIfPresent(String.self, forKey: .nextCursor)
        shows = try c.decode(Lossy<Landing.Show>.self, forKey: .shows).elements
    }
}

extension Screen where Value == Landing {
    /// A landing's answer, kept per landing for its next first frame.
    public static func landing(_ kind: LandingKind, slug: String) -> Screen {
        let slug = slug.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/"))) ?? slug
        return Screen(key: "landing-\(kind.rawValue)-\(slug)", path: "/api/app/discover/\(kind.rawValue)/\(slug)", access: .public)
    }
}

extension Screen where Value == LandingMore {
    /// A length's grid from `cursor` on.
    public static func landingMore(_ kind: LandingKind, slug: String, cursor: String) -> Screen {
        let slug = slug.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/"))) ?? slug
        return Screen(
            key: "landing-more-\(kind.rawValue)-\(slug)-\(cursor)",
            path: "/api/app/discover/\(kind.rawValue)/\(slug)/more",
            access: .public,
            query: ["cursor": cursor]
        )
    }
}
