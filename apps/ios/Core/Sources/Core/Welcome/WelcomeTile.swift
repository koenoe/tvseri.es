import Foundation

/// Where the viewer stands with a suggested series, worded by the server
/// ("Up to S02E05", "Just started", "Seen it all", "Watchlist"); nil while
/// it isn't picked. A kind a later server adds reads as `unknown` and still
/// shows its words.
public struct WelcomeState: Decodable, Sendable, Equatable {
    public enum Kind: String, OpenEnum {
        case finished
        case upToDate = "up-to-date"
        case watching
        case watchlist
        case unknown
    }

    public var kind: Kind
    public var label: String

    public init(kind: Kind, label: String) {
        self.kind = kind
        self.label = label
    }

    /// Caught up (Finished or Up to date): the profile preview's "caught up".
    /// Which step counts it is `WelcomeStanding`'s.
    public var isSeen: Bool {
        kind == .finished || kind == .upToDate
    }
}

/// One poster in a step's grid (`AppWelcomeTileSchema`).
public struct WelcomeTile: Decodable, Sendable, Equatable, Identifiable {
    public var backdropColor: String?
    public var poster: String?
    /// No episode out yet: only the watchlist, with its first air day ("Dec 18").
    public var premiere: String?
    /// Number of regular aired seasons when known; nil when unknown.
    public var seasons: Int?
    public var seriesId: Int
    public var slug: String
    public var state: WelcomeState?
    /// Under the title: the service it streams on, or the release year on search results.
    public var subline: String?
    public var title: String

    public var id: Int { seriesId }

    public init(
        backdropColor: String? = nil,
        poster: String? = nil,
        premiere: String? = nil,
        seasons: Int? = nil,
        seriesId: Int,
        slug: String,
        state: WelcomeState? = nil,
        subline: String? = nil,
        title: String
    ) {
        self.backdropColor = backdropColor
        self.poster = poster
        self.premiere = premiere
        self.seasons = seasons
        self.seriesId = seriesId
        self.slug = slug
        self.state = state
        self.subline = subline
        self.title = title
    }

    private enum CodingKeys: String, CodingKey {
        case backdropColor, poster, premiere, seasons, seriesId, slug, state, subline, title
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        backdropColor = c.section(String.self, forKey: .backdropColor)
        poster = c.section(String.self, forKey: .poster)
        premiere = c.section(String.self, forKey: .premiere)
        seasons = c.section(Int.self, forKey: .seasons)
        seriesId = try c.decode(Int.self, forKey: .seriesId)
        slug = try c.decode(String.self, forKey: .slug)
        // A state this build can't read shows the tile unpicked, never drops it.
        state = c.section(WelcomeState.self, forKey: .state)
        subline = c.section(String.self, forKey: .subline)
        title = try c.decode(String.self, forKey: .title)
    }
}

/// Today's top series where the member is, or the top one on their services.
public struct WelcomeTop: Decodable, Sendable, Equatable {
    public var backdrop: String
    public var backdropColor: String?
    /// "Today’s top series" or "Today’s top on your services"
    public var label: String
    public var seriesId: Int
    public var title: String

    public init(backdrop: String, backdropColor: String?, label: String, seriesId: Int, title: String) {
        self.backdrop = backdrop
        self.backdropColor = backdropColor
        self.label = label
        self.seriesId = seriesId
        self.title = title
    }
}

/// `GET /api/app/welcome/suggestions`: one page of a step's grid.
public struct WelcomeSuggestions: Decodable, Sendable, Equatable {
    public var items: [WelcomeTile]
    /// The page Show more asks for; nil at the end.
    public var nextPage: Int?
    /// On the watching list's first page only.
    public var top: WelcomeTop?

    public init(items: [WelcomeTile], nextPage: Int?, top: WelcomeTop?) {
        self.items = items
        self.nextPage = nextPage
        self.top = top
    }

    private enum CodingKeys: String, CodingKey {
        case items, nextPage, top
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        items = try c.decode(Lossy<WelcomeTile>.self, forKey: .items).elements
        nextPage = c.section(Int.self, forKey: .nextPage)
        top = c.section(WelcomeTop.self, forKey: .top)
    }
}

/// `GET /api/app/welcome/states?ids=`: the tiles' states again after a mark.
public struct WelcomeStates: Decodable, Sendable, Equatable {
    public struct Entry: Decodable, Sendable, Equatable {
        public var seriesId: Int
        public var state: WelcomeState?

        private enum CodingKeys: String, CodingKey {
            case seriesId, state
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            seriesId = try c.decode(Int.self, forKey: .seriesId)
            state = c.section(WelcomeState.self, forKey: .state)
        }
    }

    public var states: [Entry]
}

/// `PUT /api/app/me/welcome`: where the stamps stand after it.
public struct WelcomeStamped: Decodable, Sendable, Equatable {
    public var dismissed: Bool
    public var usernameChosen: Bool
    public var welcomeSeen: Bool

    public init(dismissed: Bool = false, usernameChosen: Bool, welcomeSeen: Bool) {
        self.dismissed = dismissed
        self.usernameChosen = usernameChosen
        self.welcomeSeen = welcomeSeen
    }

    private enum CodingKeys: String, CodingKey {
        case dismissed, usernameChosen, welcomeSeen
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        dismissed = try c.decodeIfPresent(Bool.self, forKey: .dismissed) ?? false
        usernameChosen = try c.decode(Bool.self, forKey: .usernameChosen)
        welcomeSeen = try c.decode(Bool.self, forKey: .welcomeSeen)
    }
}

/// The lists a step's grid can show.
public enum WelcomeList: String, OpenEnum, CaseIterable {
    case watching
    case topRated = "top-rated"
    case trending
    case onYourServices = "on-your-services"
    case unknown
}
