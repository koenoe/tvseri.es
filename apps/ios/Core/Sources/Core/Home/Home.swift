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
        /// One fact of the meta line with what it is, so its icon follows
        /// the fact, not its place: a date, seasons (also a premiere's "Full
        /// season"), genres.
        public struct Fact: Decodable, Sendable, Equatable {
            public enum Kind: String, OpenEnum {
                case date, seasons, genres, keyword, network, recommendation, unknown
            }

            public var kind: Kind
            public var text: String
        }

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
        /// `facts` with their kinds; nil from a server that predates it.
        public var meta: [Fact]?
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
            meta = try c.decodeIfPresent([Fact].self, forKey: .meta)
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
    }

    /// `YYYY-MM-DD` (UTC): the day Home is for.
    public var day: String
    public var sections: [Section]

    private enum CodingKeys: String, CodingKey {
        case day, sections
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        day = try container.decode(String.self, forKey: .day)
        // A kind this build doesn't know, a feature or toy of one, or a
        // section whose shape it can't read is skipped: the page leaves out
        // what it can't draw, and one section never takes Home down.
        sections = try container.decode(Lossy<Section>.self, forKey: .sections).elements.filter { section in
            switch section.kind {
            case .unknown: false
            case .feature: section.feature.map { $0.kind != .unknown } ?? false
            case .toy: section.toy.map { $0.kind != .unknown } ?? false
            default: true
            }
        }
    }
}

extension Screen where Value == Home {
    public static let home = Screen(key: "home", path: "/api/app/home", access: .public)
}
