import Foundation

/// `GET /api/app/discover/[kind]/[slug]`: a Discover landing, the same for
/// everyone: its ground, its hero, its sections in the web's order and the
/// card it ends on. A section this build can't draw is left out.
public struct Landing: Decodable, Sendable, Equatable {
    public var kind: LandingKind
    public var slug: String
    /// `#rrggbb`: the page's ground.
    public var ground: String
    public var hero: Hero
    public var sections: [Section]
    public var end: End

    public struct End: Decodable, Sendable, Equatable {
        public var line: String
        public var title: String
    }

    /// A Theme or Network hero's recommendation tile.
    public struct Spotlight: Decodable, Sendable, Equatable {
        public var backdrop: String
        public var id: Int
        public var kicker: String
        public var logo: String
        public var logoRatio: Double?
        public var meta: [DiscoverMetaItem]
        public var reason: String
        public var title: String
    }

    public struct Fact: Decodable, Sendable, Equatable {
        public var caption: String
        public var value: String
    }

    public struct Hero: Decodable, Sendable, Equatable {
        public var chipsHeading: String
        public var chips: [LandingChip]
        /// "Genres"; '' where the kind has none.
        public var crumb: String
        public var crumbTarget: LandingTarget?
        public var facts: [Fact]
        public var line: String
        public var logo: Wordmark?
        public var meta: [DiscoverMetaItem]
        public var spotlight: Spotlight?
        public var title: String

        private enum CodingKeys: String, CodingKey {
            case chipsHeading, chips, crumb, crumbTarget, facts, line, logo, meta, spotlight, title
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            chipsHeading = try c.decode(String.self, forKey: .chipsHeading)
            chips = try c.decode(Lossy<LandingChip>.self, forKey: .chips).elements.opening
            crumb = try c.decode(String.self, forKey: .crumb)
            crumbTarget = try c.decodeIfPresent(LandingTarget.self, forKey: .crumbTarget).flatMap { $0.opens ? $0 : nil }
            facts = try c.decode([Fact].self, forKey: .facts)
            line = try c.decode(String.self, forKey: .line)
            logo = try c.decodeIfPresent(Wordmark.self, forKey: .logo)
            meta = try c.decode([DiscoverMetaItem].self, forKey: .meta)
            spotlight = try? c.decodeIfPresent(Spotlight.self, forKey: .spotlight)
            title = try c.decode(String.self, forKey: .title)
        }
    }

    public struct StartPick: Decodable, Sendable, Equatable, Identifiable {
        public var kicker: String
        public var meta: [DiscoverMetaItem]
        public var show: DiscoverShow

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
        public var shows: [DiscoverShow]

        public var id: String { key }
    }

    public struct Section: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case grid, ranked, row, start, `switch`
            case unknown
        }

        public var failed: Bool
        public var icon: AppIcon?
        public var id: String
        public var kind: Kind
        public var picks: [StartPick]
        public var ranked: [RankedItem]
        public var shows: [DiscoverShow]
        public var subtitle: String
        public var switchLabel: String
        public var tabs: [Tab]
        public var title: String

        private enum CodingKeys: String, CodingKey {
            case failed, icon, id, kind, picks, ranked, shows, subtitle, switchLabel, tabs, title
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            failed = try c.decode(Bool.self, forKey: .failed)
            icon = try c.decodeIfPresent(AppIcon.self, forKey: .icon)
            id = try c.decode(String.self, forKey: .id)
            kind = try c.decode(Kind.self, forKey: .kind)
            picks = try c.decode(Lossy<StartPick>.self, forKey: .picks).elements
            ranked = try c.decode(Lossy<RankedItem>.self, forKey: .ranked).elements
            shows = try c.decode(Lossy<DiscoverShow>.self, forKey: .shows).elements
            subtitle = try c.decode(String.self, forKey: .subtitle)
            switchLabel = try c.decode(String.self, forKey: .switchLabel)
            tabs = try c.decode(Lossy<Tab>.self, forKey: .tabs).elements.filter { !$0.shows.isEmpty }
            title = try c.decode(String.self, forKey: .title)
        }

        /// Whether it has something to draw: a failed section keeps its
        /// place, the rest need their items.
        var drawable: Bool {
            if failed { return kind != .unknown }
            switch kind {
            case .grid, .row: return !shows.isEmpty
            case .ranked: return !ranked.isEmpty
            case .start: return !picks.isEmpty
            case .switch: return !tabs.isEmpty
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
        case kind, slug, ground, hero, sections, end
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        kind = try c.decode(LandingKind.self, forKey: .kind)
        slug = try c.decode(String.self, forKey: .slug)
        ground = try c.decode(String.self, forKey: .ground)
        hero = try c.decode(Hero.self, forKey: .hero)
        sections = try c.decode(Lossy<Section>.self, forKey: .sections).elements.filter(\.drawable)
        end = try c.decode(End.self, forKey: .end)
    }
}

extension Screen where Value == Landing {
    /// A landing's answer, kept per landing for its next first frame.
    public static func landing(_ kind: LandingKind, slug: String) -> Screen {
        let slug = slug.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/"))) ?? slug
        return Screen(key: "landing-\(kind.rawValue)-\(slug)", path: "/api/app/discover/\(kind.rawValue)/\(slug)", access: .public)
    }
}
