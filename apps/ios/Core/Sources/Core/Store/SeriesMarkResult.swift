import Foundation

/// What `POST /api/app/series/:id/marks` answers (`AppSeriesMarkResultSchema`):
/// everything the write changed, so the store takes it as the series' new
/// base instead of reading the series, its seasons, Home or the profile again.
public struct SeriesMarkResult: Decodable, Sendable, Equatable {
    public struct Toast: Decodable, Sendable, Equatable {
        public var title: String
    }

    /// The viewer's parts of the series page after the write.
    public var series: SeriesMe
    /// The seasons whose wall changed. One whose episodes didn't load is
    /// left out: the store reads it again itself.
    public var seasons: [Season]
    /// Where the series sits now; nil when the server didn't read it.
    public var placement: SeriesPlacement?
    /// Nil for a write the web shows no toast for (an Undo).
    public var toast: Toast?
    /// The commands that put back exactly what the write changed, in order;
    /// nil when there is nothing to undo, or when this build can't read one
    /// of them (an Undo that would put back only part of it is no Undo).
    public var undo: [SeriesMarkCommand]?

    private enum CodingKeys: String, CodingKey {
        case placement, seasons, series, toast, undo
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        series = try c.decode(SeriesMe.self, forKey: .series)
        // A season this build can't read is read again, like a missing one.
        seasons = c.lossySection([Season].self, forKey: .seasons) ?? []
        placement = c.section(SeriesPlacement.self, forKey: .placement)
        toast = c.section(Toast.self, forKey: .toast)
        undo = c.section([SeriesMarkCommand].self, forKey: .undo)
    }
}

/// Where the series sits after the write (`WriteState` for one series).
public struct SeriesPlacement: Decodable, Sendable, Equatable {
    public var counts: ProfileLibrary.Counts
    /// The card's `lastWatchedService` for the Up next after the write.
    public var lastWatchedService: String?
    public var series: Series
    /// The Continue watching card's facts line for the Up next after the
    /// write, as `/home/me` words it; nil when it has none.
    public var upNextFacts: [UpNextFact]?

    public struct Series: Decodable, Sendable, Equatable {
        /// False when the server hasn't stored the series' facts: `upNext`
        /// is then unknown, not gone.
        public var factsKnown: Bool
        /// On In progress, stopped and snoozed included.
        public var inProgress: Bool
        public var library: LibraryOn
        public var stopped: Bool
        public var upNext: UpNext?

        private enum CodingKeys: String, CodingKey {
            case factsKnown, inProgress, library, stop, upNext
        }

        private struct Stop: Decodable {
            var stopped: Bool
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            factsKnown = try c.decode(Bool.self, forKey: .factsKnown)
            inProgress = try c.decode(Bool.self, forKey: .inProgress)
            library = try c.decode(LibraryOn.self, forKey: .library)
            stopped = (try c.decode(Stop.self, forKey: .stop)).stopped
            do {
                upNext = try c.decodeIfPresent(UpNext.self, forKey: .upNext)
            } catch {
                // One this build can't read is unknown too: the card stays.
                factsKnown = false
            }
        }

        public init(factsKnown: Bool, inProgress: Bool, library: LibraryOn, stopped: Bool, upNext: UpNext?) {
            self.factsKnown = factsKnown
            self.inProgress = inProgress
            self.library = library
            self.stopped = stopped
            self.upNext = upNext
        }
    }

    private enum CodingKeys: String, CodingKey {
        case counts, lastWatchedService, series, upNextFacts
    }

    private struct CountsAnswer: Decodable {
        var all, favourites, finished, stopped, watching, watchlist: Int
        var upToDate: Int?

        private enum CodingKeys: String, CodingKey {
            case all, favourites, finished, stopped, watching, watchlist
            case upToDate = "up-to-date"
        }
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let n = try c.decode(CountsAnswer.self, forKey: .counts)
        counts = ProfileLibrary.Counts(
            all: n.all,
            favourites: n.favourites,
            finished: n.finished,
            stopped: n.stopped,
            upToDate: n.upToDate ?? 0,
            watching: n.watching,
            watchlist: n.watchlist
        )
        lastWatchedService = try c.decodeIfPresent(String.self, forKey: .lastWatchedService)
        series = try c.decode(Series.self, forKey: .series)
        upNextFacts = c.section([UpNextFact].self, forKey: .upNextFacts)
    }
}

/// The viewer's shelves for one series (`LibraryOnSchema`).
public struct LibraryOn: Decodable, Sendable, Equatable {
    public var favourite: Bool
    /// Caught up on a series that is over.
    public var finished: Bool
    public var snoozed: Bool
    public var stopped: Bool
    /// Caught up on a series still running.
    public var upToDate: Bool
    /// In progress and not stopped (a snoozed one too).
    public var watching: Bool
    public var watchlist: Bool

    public init(
        favourite: Bool = false,
        finished: Bool = false,
        snoozed: Bool = false,
        stopped: Bool = false,
        upToDate: Bool = false,
        watching: Bool = false,
        watchlist: Bool = false
    ) {
        self.favourite = favourite
        self.finished = finished
        self.snoozed = snoozed
        self.stopped = stopped
        self.upToDate = upToDate
        self.watching = watching
        self.watchlist = watchlist
    }

    private enum CodingKeys: String, CodingKey {
        case favourite, finished, snoozed, stopped, upToDate, watching, watchlist
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        favourite = try c.decode(Bool.self, forKey: .favourite)
        finished = try c.decode(Bool.self, forKey: .finished)
        snoozed = try c.decodeIfPresent(Bool.self, forKey: .snoozed) ?? false
        stopped = try c.decode(Bool.self, forKey: .stopped)
        upToDate = try c.decodeIfPresent(Bool.self, forKey: .upToDate) ?? false
        watching = try c.decode(Bool.self, forKey: .watching)
        watchlist = try c.decode(Bool.self, forKey: .watchlist)
    }
}

/// The series' Up next item (`UpNextItemSchema`): the parts a Continue
/// watching card takes from it. Its art stays the card's own, and its facts
/// line comes worded beside it (`SeriesPlacement.upNextFacts`).
public struct UpNext: Decodable, Sendable, Equatable {
    public struct NextToAir: Decodable, Sendable, Equatable {
        public var airDate: String
        public var episode: Int
        public var season: Int
    }

    public var allOutOn: String?
    public var allOutSeasons: [Int]?
    public var code: String
    public var episode: Int
    public var episodeTitle: String?
    public var firstEpisodeNumber: Int?
    public var lastWatchedAt: Double?
    public var lastWatchedCode: String?
    public var nextToAir: NextToAir?
    public var runtime: Double?
    public var season: Int
    public var seasonDone: Int?
    public var seasonTotal: Int
    public var seasonWatched: Int
    public var timeLeftMinutes: Double?
    public var toWatch: Int
}
