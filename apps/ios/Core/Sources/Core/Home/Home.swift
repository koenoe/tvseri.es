import Foundation

/// `GET /api/app/home`: Home's sections in the web page's order, each with
/// its words, the same for everyone for now. A section of a kind this build
/// doesn't know is skipped.
public struct Home: Decodable, Sendable, Equatable {
    /// What fills a section, in the web's names (`HOME_SLOTS`).
    public enum Kind: String, OpenEnum {
        case spotlight
        case premieres
        case newThisWeek = "new-this-week"
        case topPicks = "top-picks"
        case pickOne = "pick-one"
        /// What to binge: `Section.bingeWalls` carries it.
        case bingeWall = "binge-wall"
        case hiddenGems = "hidden-gems"
        /// Today's feature: `Section.feature` carries it.
        case feature
        /// Today's toy: `Section.toy` carries it.
        case toy
        case unknown
    }

    /// A series as a Home row draws it: every row reads the fields it draws,
    /// the rest are empty.
    public struct Tile: Decodable, Sendable, Equatable, Identifiable {
        /// `YYYY-MM-DD`: the day a premiere counts down to; '' for none.
        public var airDate: String
        public var backdrop: String
        /// `#rrggbb`: the page colour while its spotlight slide shows.
        public var color: String
        /// The meta line: "2026–", "1 season", "Comedy"; "Fri Dec 4", "Full season".
        public var facts: [String]
        public var hasAired: Bool?
        public var id: Int
        /// "#1 trending this week", "Season 9 premiere"; '' for none.
        public var label: String
        /// One line: the spotlight's hook, a pick's why; '' for none.
        public var line: String
        public var logo: String
        /// The logo's width / height (the web's `slide.logoRatio`), so its
        /// box is right on the first frame; nil without a logo, a known
        /// shape, or from a server that predates it.
        public var logoRatio: Double?
        /// `facts` with each one's kind and icon.
        public var meta: [Series.MetaFact]
        public var poster: String
        public var title: String

        private enum CodingKeys: String, CodingKey {
            case airDate, backdrop, color, facts, hasAired, id, label, line, logo, logoRatio, meta, poster, title
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            airDate = try c.decode(String.self, forKey: .airDate)
            backdrop = try c.decode(String.self, forKey: .backdrop)
            color = try c.decode(String.self, forKey: .color)
            facts = try c.decode([String].self, forKey: .facts)
            hasAired = try c.decodeIfPresent(Bool.self, forKey: .hasAired)
            id = try c.decode(Int.self, forKey: .id)
            label = try c.decode(String.self, forKey: .label)
            line = try c.decode(String.self, forKey: .line)
            logo = try c.decode(String.self, forKey: .logo)
            logoRatio = try c.decodeIfPresent(Double.self, forKey: .logoRatio)
            meta = try c.decode([Series.MetaFact].self, forKey: .meta)
            poster = try c.decode(String.self, forKey: .poster)
            title = try c.decode(String.self, forKey: .title)
        }

        public func inferredHasAired(now: Date = .now) -> Bool {
            if let hasAired { return hasAired }
            if !airDate.isEmpty, let days = RelativeDate.daysTo(airDate: airDate, now: now) {
                return days <= 0
            }
            return true
        }

        /// "Tonight", "3 Days", "5 Weeks": a premiere's stub, by the web's rule.
        public func countdown(now: Date) -> RelativeDate.Countdown? {
            RelativeDate.daysTo(airDate: airDate, now: now).map(RelativeDate.countdownOf(daysToGo:))
        }
    }

    public struct Section: Decodable, Sendable, Equatable {
        /// Its read failed: no items, the web's failed row in its place.
        public var failed: Bool
        public var items: [Tile]
        public var kind: Kind
        /// "Loved by the few who found them"; '' for none.
        public var subtitle: String
        /// "Top Picks for November".
        public var title: String
        /// The feature, in a `feature` section; nil elsewhere and from a
        /// server that predates it.
        public var feature: Feature?
        /// The toy, in a `toy` section; nil elsewhere.
        public var toy: Toy?
        /// What to binge's walls, in a `binge-wall` section; nil elsewhere.
        /// What's drawn of them: `walls`.
        public var bingeWalls: [BingeWall]?
    }

    public var sections: [Section]

    private enum CodingKeys: String, CodingKey {
        case sections
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        sections = try container.decode(Sections.self, forKey: .sections).drawable
    }

    /// A list of sections as this build reads it, for `/home` and
    /// `/home/me` alike: a kind it doesn't know, a feature, toy or wall of one, or
    /// a section whose shape it can't read is skipped, so the page leaves
    /// out what it can't draw and one section never takes Home down. A
    /// failed feature, toy or wall has no card to judge and keeps its place, as a
    /// failed row does.
    struct Sections: Decodable {
        var drawable: [Section]

        init(from decoder: any Decoder) throws {
            drawable = try Lossy<Section>(from: decoder).elements.filter { section in
                switch section.kind {
                case .unknown: false
                case .feature: section.failed || section.feature.map { $0.kind != .unknown } ?? false
                case .toy: section.failed || section.toy.map { $0.kind != .unknown } ?? false
                case .bingeWall: section.failed || !section.walls.isEmpty
                default: true
                }
            }
        }
    }
}

extension Screen where Value == Home {
    public static let home = Screen(key: "home", path: "/api/app/home", access: .public)
}
