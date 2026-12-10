import Foundation

/// `POST`/`DELETE /api/app/u/[username]/follow` response payload.
public struct ProfileFollowResult: Decodable, Sendable, Equatable {
    public var followerCount: Int
    public var following: Bool

    public init(followerCount: Int, following: Bool) {
        self.followerCount = followerCount
        self.following = following
    }
}

/// `PUT /api/app/me/watch-providers` response payload.
public struct ProfileWatchProvidersResult: Decodable, Sendable, Equatable {
    public var watchesOn: [ProfileProviderIcon]
    public var watchesOnExtra: Int
    /// The list the API kept, in order: Settings' shelf takes it as saved.
    public var services: [StreamingService]

    public init(watchesOn: [ProfileProviderIcon], watchesOnExtra: Int, services: [StreamingService] = []) {
        self.watchesOn = watchesOn
        self.watchesOnExtra = watchesOnExtra
        self.services = services
    }
}

/// `GET /api/app/u/[username]/overview`: Complete owner or visitor Overview page.
public struct ProfileOverview: Sendable, Equatable {
    public struct Favourites: Decodable, Sendable, Equatable {
        public var items: [FavouriteSlice]
        public var suggestions: [FavouriteSlice]
        public var totalCount: Int
    }

    public struct FavouriteSlice: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdrop: String
        public var backdropColor: String
        public var facts: [String]
        public var inFavourites: Bool
        public var logo: String
        public var logoRatio: Double?
        public var relation: ProfileRelationBadge?
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct RecentEpisode: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { "\(season)-\(episode)-\(watchedAt ?? 0)" }
        public var code: String
        public var episode: Int
        /// Minutes; a Double, as a runtime can arrive fractional (66.2 took Home down on 7 Dec).
        public var runtime: Double
        public var season: Int
        public var watchedAt: Double?
    }

    public struct RecentStack: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { "\(seriesId)-\(codeRange)-\(latestWatchedAt ?? 0)" }
        public var backdropColor: String
        public var codeRange: String
        public var episodes: [RecentEpisode]
        public var isNewToYou: Bool
        public var latestWatchedAt: Double?
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct YearSoFar: Decodable, Sendable, Equatable {
        public var currentWeekIndex: Int?
        public var hasEpisodes: Bool
        public var sentence: String?
        public var weeks: [Int]
        public var year: Int
    }

    public struct GetStarted: Decodable, Sendable, Equatable {
        public struct Step: Decodable, Sendable, Equatable, Identifiable {
            public enum Kind: String, OpenEnum {
                case alreadySeen
                case history
                case services
                case unknown
            }

            public var id: String { "\(kind.rawValue)-\(title)" }
            public var body: String
            public var done: Bool
            public var kind: Kind
            public var title: String
        }

        public struct Service: Decodable, Sendable, Equatable, Identifiable {
            public var id: Int
            public var logo: String
            public var name: String
            public var selected: Bool
        }

        public struct Show: Decodable, Sendable, Equatable, Identifiable {
            public var id: Int { seriesId }
            public var backdropColor: String
            public var poster: String
            public var seriesId: Int
            public var slug: String
            public var title: String
        }

        public var doneCount: Int
        public var regionServices: [Service]
        public var seenSuggestions: [Show]
        public var steps: [Step]
    }

    public struct BorrowedPick: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdrop: String
        public var backdropColor: String
        public var code: String
        public var episodeCount: Int
        public var episodeTitle: String
        public var facts: [String]
        public var logo: String
        public var logoRatio: Double?
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var sourceLabel: String
        public var title: String
    }

    public struct UpNext: Decodable, Sendable, Equatable {
        public var borrowedPicks: [BorrowedPick]
        public var items: [HomeMe.ContinueItem]
    }

    public struct AlmostDoneItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var code: String
        public var episode: Int
        public var firstEpisodeNumber: Int
        public var poster: String
        public var season: Int
        public var seasonDone: Int
        public var seasonTotal: Int
        public var seriesId: Int
        public var slug: String
        public var timeLeftShort: String?
        public var timeLeftText: String?
        public var title: String
        public var toGo: Int
    }

    public struct AlmostDone: Decodable, Sendable, Equatable {
        public var closestText: String?
        public var items: [AlmostDoneItem]
    }

    public struct LedgerSummaryShow: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var openCount: Int
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct SeasonLedger: Decodable, Sendable, Equatable {
        public var active: ProfileLedger?
        public var shows: [LedgerSummaryShow]
    }

    public struct PausedItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var code: String
        public var lastWatchedAt: Double?
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct Paused: Decodable, Sendable, Equatable {
        public var items: [PausedItem]
    }

    public struct OutNowItem: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case episode
            case seasonComplete = "season-complete"
            case unknown
        }

        public var id: String { "\(seriesId)-\(season)-\(episode)" }
        public var airDate: String
        public var backdropColor: String
        public var cancelled: Bool
        public var code: String
        public var episode: Int
        public var footnote: String?
        public var kind: Kind
        public var poster: String
        public var runtimeText: String?
        public var season: Int
        public var seriesId: Int
        public var slug: String
        public var subtitle: String
        public var title: String
    }

    public struct OutNow: Decodable, Sendable, Equatable {
        public var items: [OutNowItem]
        public var nextComingUpText: String?
    }

    public struct CatchingUpChip: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { code }
        public var code: String
        public var episode: Int
        public var label: String
        /// Minutes; fractional runtimes decode.
        public var runtime: Double?
    }

    public struct CatchingUpRunway: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case outNow = "out-now"
            case upcoming
            case unknown
        }

        public var date: String
        public var daysToGo: Int?
        public var kind: Kind
        public var label: String
    }

    public struct CatchingUpItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var chips: [CatchingUpChip]
        public var nextCode: String
        public var nextSeasonChip: String?
        public var nextTitle: String
        public var overflowCount: Int
        public var poster: String
        public var runtimeText: String?
        public var runway: CatchingUpRunway?
        public var season: Int
        public var seriesId: Int
        public var slug: String
        public var title: String
        public var waitingCount: Int
    }

    public struct CatchingUp: Decodable, Sendable, Equatable {
        public var items: [CatchingUpItem]
    }

    public struct ComingUpLaterItem: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case binge
            case returning
            case unknown
        }

        public var id: String { "\(seriesId)-\(date)" }
        public var backdropColor: String
        public var date: String
        public var daysToGo: Int
        public var kind: Kind
        public var label: String
        public var poster: String
        public var progressFraction: Double
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct ComingUp: Decodable, Sendable, Equatable {
        public var later: [ComingUpLaterItem]
        public var nothingAhead: Bool
        public var tickets: [HomeMe.ThisWeekItem]
    }

    public struct CirclePickPerson: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { username }
        public var level: SeriesMe.TasteLevel?
        public var sharedCount: Int
        public var username: String
    }

    public struct CirclePick: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdrop: String
        public var backdropColor: String
        public var logo: String
        public var logoRatio: Double?
        public var people: [CirclePickPerson]
        public var reason: String
        public var seasonsEpisodes: String
        public var seriesId: Int
        public var slug: String
        public var title: String
        public var year: String
    }

    public struct Circle: Decodable, Sendable, Equatable {
        public var followingCount: Int
        public var picks: [CirclePick]
    }

    public struct PickOneCard: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var metaLine: String
        public var networkLogo: String?
        public var networkName: String?
        public var onWatchlist: Bool
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct PickOne: Decodable, Sendable, Equatable {
        public enum Source: String, OpenEnum {
            case circle
            case empty
            case trending
            case watchlist
            case unknown
        }

        public var badge: String?
        public var cards: [PickOneCard]
        public var source: Source
        public var watchlistCount: Int
    }

    /// The owner's lanes, each decoded on its own (`section`): nil is a lane
    /// this build couldn't read, drawn as its failed block. `getStarted` is
    /// nil by design once it's done, so a failed one just hides.
    public struct Owner: Sendable, Equatable {
        public var almostDone: AlmostDone?
        public var catchingUp: CatchingUp?
        public var circle: Circle?
        public var comingUp: ComingUp?
        public var getStarted: GetStarted?
        public var outNow: OutNow?
        public var paused: Paused?
        public var pickOne: PickOne?
        public var seasonLedger: SeasonLedger?
        public var upNext: UpNext?
    }

    public struct AlsoWatchingItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var canAddWatchlist: Bool
        public var isNewToYou: Bool
        public var lastWatchedAt: Double?
        public var lastWatchedCode: String?
        public var onWatchlist: Bool
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct AlsoWatching: Decodable, Sendable, Equatable {
        public var items: [AlsoWatchingItem]
    }

    public struct BothWatchItem: Decodable, Sendable, Equatable, Identifiable {
        public enum NextTone: String, OpenEnum {
            case cyan
            case `default`
            case pink
            case unknown
        }

        public var id: Int { seriesId }
        public var backdropColor: String
        public var factsLine: String
        public var nextLabel: String?
        public var nextTone: NextTone
        public var poster: String
        public var relationLine: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct BothWatch: Decodable, Sendable, Equatable {
        public var items: [BothWatchItem]
        public var sharedCount: Int
    }

    public struct MatchProofPart: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case series
            case text
            case unknown
        }

        public var kind: Kind
        public var seriesId: Int?
        public var text: String
    }

    public struct MatchNewShow: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var onWatchlist: Bool
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct Match: Decodable, Sendable, Equatable {
        public var lead: String
        public var level: SeriesMe.TasteLevel?
        public var levelWord: String?
        public var newToYou: [MatchNewShow]
        public var notEnough: Bool
        public var proofParts: [MatchProofPart]
        public var sharedCount: Int
    }

    public struct TasteSplitItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: String { genreSlug }
        public var genreName: String
        public var genreSlug: String
        public var ownerLabel: String
        public var theirCount: Int
        public var theirFraction: Double
        public var yourCount: Int
        public var yourFraction: Double
    }

    public struct TasteSplit: Decodable, Sendable, Equatable {
        public var items: [TasteSplitItem]
    }

    public struct WatchingNow: Decodable, Sendable, Equatable {
        public var backdrop: String
        public var backdropColor: String
        public var code: String
        public var episodeTitle: String
        public var facts: [String]
        public var isNewToYou: Bool
        public var logo: String
        public var logoRatio: Double?
        public var onWatchlist: Bool
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct WatchlistPoster: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var backdropColor: String
        public var poster: String
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct Watchlist: Decodable, Sendable, Equatable {
        public var count: Int
        public var posters: [WatchlistPoster]
    }

    /// A visitor's lanes, each decoded on its own like `Owner`'s; `match`
    /// and `watchingNow` are nil by design too, so a failed one hides.
    public struct Visitor: Sendable, Equatable {
        public var alsoWatching: AlsoWatching?
        public var bothWatch: BothWatch?
        public var match: Match?
        public var tasteSplit: TasteSplit?
        public var watchingNow: WatchingNow?
        public var watchlist: Watchlist?
    }

    /// nil: Favourites didn't decode (its failed block shows).
    public var favourites: Favourites?
    /// The page's frame: the one part that fails the whole answer.
    public var identity: ProfileIdentity
    public var owner: Owner?
    /// nil: the list didn't decode; a stack that doesn't is skipped.
    public var recentlyWatched: [RecentStack]?
    public var visitor: Visitor?
    /// nil: its read failed or didn’t decode (its failed block shows); a
    /// year with no episodes yet still comes, with `hasEpisodes` false.
    public var yearSoFar: YearSoFar?
}

extension ProfileOverview: Decodable {
    private enum CodingKeys: String, CodingKey {
        case favourites, identity, owner, recentlyWatched, visitor, yearSoFar
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        identity = try c.decode(ProfileIdentity.self, forKey: .identity)
        favourites = c.section(Favourites.self, forKey: .favourites)
        owner = c.section(Owner.self, forKey: .owner)
        recentlyWatched = c.lossySection([RecentStack].self, forKey: .recentlyWatched)
        visitor = c.section(Visitor.self, forKey: .visitor)
        yearSoFar = c.section(YearSoFar.self, forKey: .yearSoFar)
    }
}

extension ProfileOverview.Owner: Decodable {
    private enum CodingKeys: String, CodingKey {
        case almostDone, catchingUp, circle, comingUp, getStarted, outNow, paused, pickOne, seasonLedger, upNext
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        almostDone = c.section(ProfileOverview.AlmostDone.self, forKey: .almostDone)
        catchingUp = c.section(ProfileOverview.CatchingUp.self, forKey: .catchingUp)
        circle = c.section(ProfileOverview.Circle.self, forKey: .circle)
        comingUp = c.section(ProfileOverview.ComingUp.self, forKey: .comingUp)
        getStarted = c.section(ProfileOverview.GetStarted.self, forKey: .getStarted)
        outNow = c.section(ProfileOverview.OutNow.self, forKey: .outNow)
        paused = c.section(ProfileOverview.Paused.self, forKey: .paused)
        pickOne = c.section(ProfileOverview.PickOne.self, forKey: .pickOne)
        seasonLedger = c.section(ProfileOverview.SeasonLedger.self, forKey: .seasonLedger)
        upNext = c.section(ProfileOverview.UpNext.self, forKey: .upNext)
    }
}

extension ProfileOverview.Visitor: Decodable {
    private enum CodingKeys: String, CodingKey {
        case alsoWatching, bothWatch, match, tasteSplit, watchingNow, watchlist
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        alsoWatching = c.section(ProfileOverview.AlsoWatching.self, forKey: .alsoWatching)
        bothWatch = c.section(ProfileOverview.BothWatch.self, forKey: .bothWatch)
        match = c.section(ProfileOverview.Match.self, forKey: .match)
        tasteSplit = c.section(ProfileOverview.TasteSplit.self, forKey: .tasteSplit)
        watchingNow = c.section(ProfileOverview.WatchingNow.self, forKey: .watchingNow)
        watchlist = c.section(ProfileOverview.Watchlist.self, forKey: .watchlist)
    }
}
