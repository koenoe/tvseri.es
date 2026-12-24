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
        /// "#1 trending this week"; a premiere's "Season 9", "New series", on
        /// the lead "Season 9 premiere", "Series premiere"; '' for none.
        public var label: String
        /// Premieres' wide ticket: at most one, first in its row.
        public var lead: Bool
        /// One line: the spotlight's hook, a pick's why; '' for none.
        public var line: String
        public var logo: String
        /// The logo's width / height (the web's `slide.logoRatio`), so its
        /// box is right on the first frame; nil without a logo, a known
        /// shape, or from a server that predates it.
        public var logoRatio: Double?
        /// `facts` with each one's kind and icon.
        public var meta: [Series.MetaFact]
        /// Where a premiere is on: spoken on every ticket, drawn on the lead.
        public var network: Network?
        public var poster: String
        public var title: String

        public struct Network: Decodable, Sendable, Equatable {
            public var name: String
            /// Nil when there is none to draw: its name then.
            public var wordmark: Wordmark?
        }

        private enum CodingKeys: String, CodingKey {
            case airDate, backdrop, color, facts, hasAired, id, label, lead, line, logo, logoRatio, meta, network, poster, title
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
            // The placeholder and a kept answer from before it leave it out.
            lead = try c.decodeIfPresent(Bool.self, forKey: .lead) ?? false
            line = try c.decode(String.self, forKey: .line)
            logo = try c.decode(String.self, forKey: .logo)
            logoRatio = try c.decodeIfPresent(Double.self, forKey: .logoRatio)
            meta = try c.decode([Series.MetaFact].self, forKey: .meta)
            network = try c.decodeIfPresent(Network.self, forKey: .network)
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

        /// "Today", "3 Days", "5 Weeks": a premiere's stub, by the web's rule.
        public func countdown(now: Date) -> RelativeDate.Countdown? {
            RelativeDate.daysTo(airDate: airDate, now: now).map(RelativeDate.countdownOf(daysToGo:))
        }

        /// A premiere's name for VoiceOver (the web's `ticketLabel`): "Dept.
        /// Q, Season 2, Thu Nov 12, on Netflix". On the day itself the date
        /// starts with Today, the stub's word, as the stub isn't spoken.
        public func spokenPremiere(now: Date) -> String {
            let isToday = countdown(now: now)?.unit == .today
            let date = meta.first { $0.kind == .date }?.text
            return [title, label, isToday ? "Today" : nil, date, network.map { "on \($0.name)" }]
                .compactMap { $0 }
                .filter { !$0.isEmpty }
                .joined(separator: ", ")
        }
    }

    public struct Section: Decodable, Sendable, Equatable {
        /// Its read failed: no items, the web's failed row in its place.
        public var failed: Bool
        public var items: [Tile]
        public var kind: Kind
        /// "New series and new seasons, next 60 days"; '' for none.
        public var subtitle: String
        /// "Top Picks for November", "What to binge".
        public var title: String
        /// What to binge's walls, nil elsewhere; what's drawn of them: `walls`.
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
    /// `/home/me` alike: a kind it doesn't know, a What to binge without a wall it
    /// knows, or a section whose shape it can't read is skipped, so the page
    /// leaves out what it can't draw and one section never takes Home down.
    /// A failed section has nothing to judge and keeps its place.
    struct Sections: Decodable {
        var drawable: [Section]

        init(from decoder: any Decoder) throws {
            drawable = try Lossy<Section>(from: decoder).elements.filter { section in
                switch section.kind {
                case .unknown: false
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
