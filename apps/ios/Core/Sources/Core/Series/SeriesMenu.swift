import Foundation

/// A series tile's long-press menu (owner, 12 Dec): one shape everywhere,
/// short labels, and only what fits where the press happens. Signed in:
/// the one step for where the viewer is in the series, the watchlist (until
/// started), favourites, Share; the viewer's own in-progress surfaces add
/// Open Remote, which holds the rest (wait to binge, snooze, stop, history).
/// Signed out: Sign in to track and Share, where the tile allows a menu.
public enum SeriesMenu {
    /// Where the long press happens: every tile that carries the menu.
    public enum Surface: String, CaseIterable, Sendable {
        /// Home's Continue watching head card; Profile overview's Up next.
        case upNext
        /// Home's Continue watching lane beside or under the card.
        case inProgressLane
        /// The owner's Library Watching shelf.
        case watchingShelf
        /// Home's This week for you.
        case thisWeek
        /// Profile overview's Coming up.
        case comingUp
        /// The Library Calendar's day tickets.
        case calendar
        /// Every poster row and grid (Home, Discover, Recommendations,
        /// Known for, the signed-out landing).
        case poster
        /// Home's New this week lead card.
        case leadTile
        /// Home's Premieres ticket.
        case premiereTicket
        /// What to binge's pictures on Home.
        case bingeWall
        /// Home's More {genre} backdrop tiles.
        case moreGenre
        /// Home's If you liked card: its source and its picks.
        case ifYouLiked
        /// Search's series results.
        case searchCell
        /// The Person page's Career chart rows.
        case careerRow
        /// The Person page's Career rows still to come.
        case careerUpcomingRow
        /// The Person page's Series list.
        case personSeriesRow
        /// Every other Library shelf tile, and any member's shelf.
        case libraryShelf

        /// The viewer's own in-progress surfaces: the Remote is one press
        /// away from the menu.
        public var opensRemote: Bool {
            switch self {
            case .upNext, .inProgressLane, .watchingShelf, .thisWeek, .comingUp, .calendar: true
            default: false
            }
        }

        /// A ticket marks only once its own episode is out.
        public var isTicket: Bool {
            switch self {
            case .thisWeek, .comingUp, .calendar: true
            default: false
            }
        }

        /// The viewer's own surfaces only show signed in: no menu signed out.
        public var allowsSignedOut: Bool {
            !opensRemote
        }
    }

    /// One key in the menu.
    public enum Item: Hashable, Sendable {
        /// A series not started: marks every aired episode.
        case markSeries
        /// A series started: marks the next episode (`code` when known).
        case markNext(code: String?)
        /// A stopped series back to Watching, in place of the mark.
        case watchingAgain
        /// A toggle, checked while the series is on the list.
        case watchlist(on: Bool)
        /// A toggle, checked while the series is a favourite.
        case favourite(on: Bool)
        /// The series' web page, as the Series page shares it.
        case share
        case openRemote
        case signIn

        /// The key's title, one line at the default type size (owner, 12 Dec:
        /// short items): UK English, "series", sentence case. A code never
        /// rides in it; it's the `subtitle`.
        public var label: String {
            switch self {
            case .markSeries: "Mark as watched"
            case .markNext: "Mark watched"
            case .watchingAgain: "Watching again"
            // Native menu toggles: the system's checkmark says whether it's on.
            case .watchlist: "Watchlist"
            case .favourite: "Favourite"
            case .share: "Share"
            case .openRemote: "Open Remote"
            case .signIn: "Sign in to track"
            }
        }

        /// The key's second line, iOS menus' own place for detail: the
        /// episode a mark writes ("S02E05"; the app adds its title where it
        /// fits). Nil for every other key.
        public var subtitle: String? {
            guard case let .markNext(code) = self else { return nil }
            return code ?? "Next episode"
        }
    }

    /// What the menu knows about the viewer and the series at the press.
    public struct State: Equatable, Sendable {
        public var signedIn: Bool
        public var started: Bool
        public var allWatched: Bool
        public var onWatchlist: Bool
        public var favourite: Bool
        /// The series has aired (`Series.hasAired`).
        public var aired: Bool
        /// A ticket's own episode is out (read on tickets only).
        public var episodeAired: Bool
        /// The Remote's next key is off (the server's word).
        public var nextDisabled: Bool
        public var stopped: Bool
        /// The next episode's code, for "Mark S02E05 watched".
        public var nextCode: String?

        public init(
            signedIn: Bool = true,
            started: Bool = false,
            allWatched: Bool = false,
            onWatchlist: Bool = false,
            favourite: Bool = false,
            aired: Bool = true,
            episodeAired: Bool = true,
            nextDisabled: Bool = false,
            stopped: Bool = false,
            nextCode: String? = nil
        ) {
            self.signedIn = signedIn
            self.started = started
            self.allWatched = allWatched
            self.onWatchlist = onWatchlist
            self.favourite = favourite
            self.aired = aired
            self.episodeAired = episodeAired
            self.nextDisabled = nextDisabled
            self.stopped = stopped
            self.nextCode = nextCode
        }

        /// The state from what the device holds: the member's state for the
        /// series (its store entry or kept copy) first, else Home's id sets
        /// and the tile's own words. `airedHint` is the tile's (a ticket's:
        /// whether its episode is out), `stoppedHint` the Stopped shelf's,
        /// `nextCode` the tile's next episode.
        public init(
            signedIn: Bool,
            seriesID: Int,
            on surface: Surface,
            me: SeriesMe?,
            watchlistIds: Set<Int>,
            inProgressIds: Set<Int>,
            watchedIds: Set<Int>,
            airedHint: Bool,
            stoppedHint: Bool = false,
            nextCode: String? = nil
        ) {
            let stopped = me?.remote.stop.latched ?? stoppedHint
            self.init(
                signedIn: signedIn,
                started: me?.started == true || stopped
                    || inProgressIds.contains(seriesID) || watchedIds.contains(seriesID),
                allWatched: me?.allWatched == true || watchedIds.contains(seriesID),
                onWatchlist: me?.lists.watchlist ?? watchlistIds.contains(seriesID),
                favourite: me?.lists.favourite == true,
                aired: Series.hasAired(nil, me: me, hint: airedHint),
                // A ticket's word is its episode's too: the series may have
                // aired long before it.
                episodeAired: !surface.isTicket || airedHint,
                nextDisabled: me?.remote.next.disabled == true,
                stopped: stopped,
                nextCode: nextCode ?? me?.remote.next.episode?.code
            )
        }
    }

    /// The menu's keys in their sections (dividers between them); empty
    /// where the tile has no menu.
    public static func sections(on surface: Surface, _ state: State) -> [[Item]] {
        guard state.signedIn else {
            return surface.allowsSignedOut ? [[.signIn], [.share]] : []
        }
        var progress: [Item] = []
        if let step = step(state, on: surface) { progress.append(step) }
        if surface.opensRemote { progress.append(.openRemote) }

        var lists: [Item] = []
        // The API parks a started series' watchlist entry; one already on it
        // can still come off.
        if !state.started || state.onWatchlist { lists.append(.watchlist(on: state.onWatchlist)) }
        lists.append(.favourite(on: state.favourite))

        return [progress, lists, [.share]].filter { !$0.isEmpty }
    }

    /// The keys in order, without the sections.
    public static func items(on surface: Surface, _ state: State) -> [Item] {
        sections(on: surface, state).flatMap(\.self)
    }

    /// The one step for where the viewer is: back to watching a stopped
    /// series, else the next mark while there's one to make.
    private static func step(_ state: State, on surface: Surface) -> Item? {
        if state.stopped { return .watchingAgain }
        // Only a ticket waits for its own episode.
        let out = state.aired && (state.episodeAired || !surface.isTicket)
        guard !state.allWatched, out, !state.nextDisabled else { return nil }
        return state.started ? .markNext(code: state.nextCode) : .markSeries
    }
}
