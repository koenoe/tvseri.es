import Foundation

/// `GET /api/app/home/me`: the signed-in viewer's personal Home overlay.
public struct HomeMe: Decodable, Sendable, Equatable {
    public struct ContinueItem: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int { seriesId }
        public var airedCount: Int
        public var airedPercent: Double
        public var allOutOn: String?
        public var backdrop: String
        public var backdropColor: String
        public var code: String
        public var dripFact: String?
        public var episode: Int
        public var episodeTitle: String
        /// The card's facts line, worded and ordered by the server.
        public var facts: [UpNextFact]
        public var hasMoreAiredSeasons: Bool
        public var lastWatchedAt: Double?
        public var lastWatchedCode: String?
        /// The card's pill, worded by the server as the web's card words it:
        /// "S02E03 · BBC iPlayer, last night", "Last watched S02E03
        /// yesterday"; nil from a server before it (`lastWatchedLine`).
        public var lastWatchedLabel: String?
        public var logo: String
        public var logoRatio: Double?
        public var poster: String
        /// An In progress row's synced watch of the last week: when it came
        /// in (epoch ms), worded on the app's clock (`recentSyncLine`); nil
        /// without one.
        public var recentSyncAt: Double?
        /// That watch's service ("Prime Video"), also the line's short form
        /// for a row too narrow for the day; nil without one.
        public var recentSyncService: String?
        public var runtime: Double
        public var season: Int
        public var seasonDone: Int
        public var seriesId: Int
        public var slug: String
        public var still: String
        public var timeLeftMinutes: Int?
        public var title: String
        public var totalCount: Int
        public var toWatch: Int
        public var watchedCount: Int

        private enum CodingKeys: String, CodingKey {
            case airedCount, airedPercent, allOutOn, backdrop, backdropColor
            case code, dripFact, episode, episodeTitle, facts, hasMoreAiredSeasons, lastWatchedAt
            case lastWatchedCode, lastWatchedLabel, logo, logoRatio, poster, recentSyncAt, recentSyncService, runtime, season, seasonDone
            case seriesId, slug, still, timeLeftMinutes, title, totalCount
            case toWatch, watchedCount
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            airedCount = try c.decode(Int.self, forKey: .airedCount)
            airedPercent = try c.decode(Double.self, forKey: .airedPercent)
            allOutOn = try c.decodeIfPresent(String.self, forKey: .allOutOn)
            backdrop = try c.decode(String.self, forKey: .backdrop)
            backdropColor = try c.decode(String.self, forKey: .backdropColor)
            code = try c.decode(String.self, forKey: .code)
            dripFact = try c.decodeIfPresent(String.self, forKey: .dripFact)
            episode = try c.decode(Int.self, forKey: .episode)
            episodeTitle = try c.decode(String.self, forKey: .episodeTitle)
            facts = try c.decode([UpNextFact].self, forKey: .facts)
            hasMoreAiredSeasons = try c.decode(Bool.self, forKey: .hasMoreAiredSeasons)
            lastWatchedAt = try c.decodeIfPresent(Double.self, forKey: .lastWatchedAt)
            lastWatchedCode = try c.decodeIfPresent(String.self, forKey: .lastWatchedCode)
            lastWatchedLabel = try c.decodeIfPresent(String.self, forKey: .lastWatchedLabel)
            recentSyncAt = try c.decodeIfPresent(Double.self, forKey: .recentSyncAt)
            recentSyncService = try c.decodeIfPresent(String.self, forKey: .recentSyncService)
            logo = try c.decode(String.self, forKey: .logo)
            logoRatio = try c.decodeIfPresent(Double.self, forKey: .logoRatio)
            poster = try c.decode(String.self, forKey: .poster)
            runtime = try c.decode(Double.self, forKey: .runtime)
            season = try c.decode(Int.self, forKey: .season)
            watchedCount = try c.decode(Int.self, forKey: .watchedCount)
            totalCount = try c.decode(Int.self, forKey: .totalCount)
            seasonDone = try c.decode(Int.self, forKey: .seasonDone)
            seriesId = try c.decode(Int.self, forKey: .seriesId)
            slug = try c.decode(String.self, forKey: .slug)
            still = try c.decode(String.self, forKey: .still)
            toWatch = try c.decode(Int.self, forKey: .toWatch)
            timeLeftMinutes = try c.decodeIfPresent(Int.self, forKey: .timeLeftMinutes)
            title = try c.decode(String.self, forKey: .title)
        }

        /// The card's pill: the server's words; an answer from before them
        /// says "Last watched S02E01 yesterday", as the web does for a watch
        /// no sync brought. Nil with nothing watched yet.
        public func lastWatchedLine(now: Date) -> String? {
            if let lastWatchedLabel, !lastWatchedLabel.isEmpty { return lastWatchedLabel }
            guard let lastWatchedAt, let lastWatchedCode, !lastWatchedCode.isEmpty else { return nil }
            let when = RelativeDate.when(Date(timeIntervalSince1970: lastWatchedAt / 1000), now: now, capital: false)
            return "Last watched \(lastWatchedCode) \(when)"
        }

        /// An In progress row's line, as the web's `recentSyncLabel` words
        /// it: the service, then the day by `syncedWhen` ("BBC iPlayer, last
        /// night", "Prime Video, Mon"). Nil without a synced watch of the
        /// last week.
        public func recentSyncLine(now: Date) -> String? {
            guard let recentSyncAt, let recentSyncService, !recentSyncService.isEmpty else { return nil }
            let when = RelativeDate.syncedWhen(Date(timeIntervalSince1970: recentSyncAt / 1000), now: now)
            return "\(recentSyncService), \(when)"
        }

        /// The facts a line this wide draws: a phone's leaves out the
        /// wide-only ones (Latest episode, Season finale).
        public func facts(wide: Bool) -> [UpNextFact] {
            facts.filter { wide || !$0.wideOnly }
        }
    }

    public struct ContinueWatching: Decodable, Sendable, Equatable {
        /// Every series in progress, the ones not drawn too.
        public var count: Int
        public var items: [ContinueItem]
        /// The In progress lane's badge: every series in progress after the
        /// Up next card's, however few rows the pose draws (the server's,
        /// the web lane's number).
        public var laneCount: Int

        public init(count: Int, items: [ContinueItem], laneCount: Int) {
            self.count = count
            self.items = items
            self.laneCount = laneCount
        }

        private enum CodingKeys: String, CodingKey {
            case count, items, laneCount
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            count = try c.decode(Int.self, forKey: .count)
            items = try c.decode(Lossy<ContinueItem>.self, forKey: .items).elements
            laneCount = try c.decode(Int.self, forKey: .laneCount)
        }

        /// The lane once only `kept` of its cards are left (the store's
        /// writes took the others out): the cards that left leave both
        /// counts. nil when none is left.
        public func keeping(_ kept: [ContinueItem]) -> ContinueWatching? {
            guard !kept.isEmpty else { return nil }
            let left = items.count - kept.count
            return ContinueWatching(count: max(0, count - left), items: kept, laneCount: max(0, laneCount - left))
        }
    }

    public struct ThisWeekItem: Decodable, Sendable, Equatable, Identifiable {
        public enum Kind: String, OpenEnum {
            case episode, finale, premiere, unknown
        }

        public struct Provider: Decodable, Sendable, Equatable {
            public var logo: String
            public var name: String
        }

        public var id: String { "\(seriesId)-\(season)-\(episode)" }
        public var airDate: String
        public var backdrop: String
        public var code: String?
        public var color: String
        public var episode: Int
        public var facts: [String]
        public var isFinale: Bool
        public var kind: Kind
        public var label: String
        public var logo: String
        public var logoRatio: Double?
        public var meta: [Series.MetaFact]
        public var note: String?
        public var onWatchlist: Bool
        public var poster: String
        public var provider: Provider?
        public var season: Int
        public var seriesId: Int
        public var title: String
        public var waiting: Bool

        public func inferredHasAired(now: Date = .now) -> Bool {
            if season > 1 || episode > 1 { return true }
            if !airDate.isEmpty, let days = RelativeDate.daysTo(airDate: airDate, now: now) {
                return days <= 0
            }
            return true
        }

        private enum CodingKeys: String, CodingKey {
            case airDate, backdrop, code, color, episode, facts, isFinale, kind
            case label, logo, logoRatio, meta, note, onWatchlist, poster
            case provider, season, seriesId, title, waiting
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            airDate = try c.decode(String.self, forKey: .airDate)
            backdrop = try c.decode(String.self, forKey: .backdrop)
            code = try c.decodeIfPresent(String.self, forKey: .code)
            color = try c.decode(String.self, forKey: .color)
            episode = try c.decode(Int.self, forKey: .episode)
            facts = try c.decode([String].self, forKey: .facts)
            isFinale = try c.decode(Bool.self, forKey: .isFinale)
            kind = try c.decode(Kind.self, forKey: .kind)
            label = try c.decode(String.self, forKey: .label)
            logo = try c.decode(String.self, forKey: .logo)
            logoRatio = try c.decodeIfPresent(Double.self, forKey: .logoRatio)
            meta = try c.decode([Series.MetaFact].self, forKey: .meta)
            note = try c.decodeIfPresent(String.self, forKey: .note)
            onWatchlist = try c.decode(Bool.self, forKey: .onWatchlist)
            poster = try c.decode(String.self, forKey: .poster)
            provider = try c.decodeIfPresent(Provider.self, forKey: .provider)
            season = try c.decode(Int.self, forKey: .season)
            seriesId = try c.decode(Int.self, forKey: .seriesId)
            title = try c.decode(String.self, forKey: .title)
            waiting = try c.decode(Bool.self, forKey: .waiting)
        }
    }

    public struct BecauseYouWatched: Decodable, Sendable, Equatable {
        public var items: [Home.Tile]
        public var sourceTitle: String
        public var subtitle: String
        public var title: String
    }

    public struct MoreGenre: Decodable, Sendable, Equatable {
        public var genreName: String
        public var items: [Home.Tile]
        public var subtitle: String
        public var title: String
    }

    public struct IfYouLiked: Decodable, Sendable, Equatable {
        public struct Source: Decodable, Sendable, Equatable {
            public enum FromKind: String, OpenEnum {
                case favorite, watched, unknown
            }

            public var from: String
            public var fromKind: FromKind
            public var id: Int
            public var meta: [Series.MetaFact]
            public var poster: String
            public var title: String

            private enum CodingKeys: String, CodingKey {
                case from, fromKind, id, meta, poster, title
            }

            public init(from decoder: any Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                from = try c.decode(String.self, forKey: .from)
                fromKind = try c.decode(FromKind.self, forKey: .fromKind)
                id = try c.decode(Int.self, forKey: .id)
                meta = try c.decode([Series.MetaFact].self, forKey: .meta)
                poster = try c.decode(String.self, forKey: .poster)
                title = try c.decode(String.self, forKey: .title)
            }
        }

        public struct Pick: Decodable, Sendable, Equatable, Identifiable {
            public enum ReasonKind: String, OpenEnum {
                case genre, network, theme, unknown
            }

            public var id: Int
            public var poster: String
            public var reason: String
            public var reasonKind: ReasonKind?
            public var title: String
            public var year: String
        }

        public var items: [Pick]
        public var source: Source
        public var subline: String
        public var title: String
    }

    public var becauseYouWatched: BecauseYouWatched?
    public var continueWatching: ContinueWatching?
    /// Continue watching's read failed: the row's failed card in its
    /// place, never "nothing in progress".
    public var continueWatchingFailed: Bool
    public var day: String
    public var hiddenIds: [Int]
    public var ifYouLiked: IfYouLiked?
    public var inProgressIds: [Int]
    public var moreGenre: MoreGenre?
    /// Home's sections as the viewer's own plan draws them, in the page's
    /// order (`Home.Section`s, the same lenient read as `/home`'s); nil when
    /// they didn't decode, and Home draws `/home`'s.
    public var sections: [Home.Section]?
    /// Finish setting up, above Continue watching, and the empty states
    /// that lead back into the welcome; nil once done, 30 days after
    /// sign-up, or when this build can't read it.
    public var setup: AppSetup?
    public var spotlightLines: [String: String]
    public var startedIds: [Int]?
    /// Continue watching's line about the viewer's streaming syncs; nil
    /// with nothing to say.
    public var syncNote: SyncNote?
    /// A first sync's strip, shown even without Continue watching, in its
    /// place; nil without one
    public var syncStrip: SyncStrip?
    public var thisWeek: [ThisWeekItem]
    /// This week's read failed: its failed card, never an empty week.
    public var thisWeekFailed: Bool
    /// The row's heading, in the server's words only; nil when this build
    /// can't read it, and then there is no This week row.
    public var thisWeekHead: ThisWeekHead?
    /// The Up to date part of `watchedIds` (the rest is Finished): the web's
    /// five states for a series' mark pair.
    public var upToDateIds: [Int]
    public var watchedIds: [Int]
    public var watchlistIds: [Int]

    private enum CodingKeys: String, CodingKey {
        case becauseYouWatched, continueWatching, continueWatchingFailed, day, hiddenIds
        case ifYouLiked, inProgressIds, moreGenre, sections, setup, spotlightLines, startedIds, syncNote, syncStrip, thisWeek
        case thisWeekFailed, thisWeekHead, upToDateIds, watchedIds, watchlistIds
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        // The id lists drive every viewer-specific control, so they stay
        // strict; every row is its own part (`section`), so one this build
        // can't read hides that row, never the whole personal Home.
        day = try c.decode(String.self, forKey: .day)
        hiddenIds = try c.decode([Int].self, forKey: .hiddenIds)
        watchedIds = try c.decode([Int].self, forKey: .watchedIds)
        watchlistIds = try c.decode([Int].self, forKey: .watchlistIds)
        inProgressIds = c.section([Int].self, forKey: .inProgressIds) ?? []
        startedIds = c.section([Int].self, forKey: .startedIds)
        becauseYouWatched = c.section(BecauseYouWatched.self, forKey: .becauseYouWatched)
        continueWatching = c.section(ContinueWatching.self, forKey: .continueWatching)
        ifYouLiked = c.section(IfYouLiked.self, forKey: .ifYouLiked)
        moreGenre = c.section(MoreGenre.self, forKey: .moreGenre)
        sections = c.section(Home.Sections.self, forKey: .sections)?.drawable
        setup = c.section(AppSetup.self, forKey: .setup)
        spotlightLines = c.section([String: String].self, forKey: .spotlightLines) ?? [:]
        syncNote = c.section(SyncNote.self, forKey: .syncNote)
        syncStrip = c.section(SyncStrip.self, forKey: .syncStrip)
        thisWeek = c.lossySection([ThisWeekItem].self, forKey: .thisWeek) ?? []
        continueWatchingFailed = c.section(Bool.self, forKey: .continueWatchingFailed) ?? false
        thisWeekFailed = c.section(Bool.self, forKey: .thisWeekFailed) ?? false
        thisWeekHead = c.section(ThisWeekHead.self, forKey: .thisWeekHead)
        // No heading, no row, as a sibling row this build can't read: never
        // tickets or a failed card without the server's words over them.
        if thisWeekHead == nil {
            thisWeek = []
            thisWeekFailed = false
        }
        upToDateIds = c.section([Int].self, forKey: .upToDateIds) ?? []
    }

    /// "This week for you" and the line beside it (`thisWeekHead`); kept in
    /// `HomeSlotHint` for the screens drawn before an answer.
    public struct ThisWeekHead: Codable, Sendable, Equatable {
        public var subtitle: String
        public var title: String

        public init(subtitle: String, title: String) {
            self.subtitle = subtitle
            self.title = title
        }
    }

    public var watchedSet: Set<Int> { Set(watchedIds) }
    public var watchlistSet: Set<Int> { Set(watchlistIds) }
    public var hiddenSet: Set<Int> { Set(hiddenIds) }
    public var inProgressSet: Set<Int> { Set(inProgressIds) }
    public var startedSet: Set<Int> { Set(startedIds ?? []) }
}

extension Screen where Value == HomeMe {
    public static func homeMe(
        region: String = Locale.appRegion
    ) -> Screen {
        let code = Locale.regionCode(region)
        return Screen(
            key: "home-me-\(code)",
            path: "/api/app/home/me",
            query: ["region": code]
        )
    }
}
