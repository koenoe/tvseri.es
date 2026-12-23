import Core
import Foundation
import Testing

/// A series tile's long-press menu (owner, 12 Dec): one shape, in one order,
/// on every tile; Open Remote only on the viewer's own in-progress
/// surfaces; Share on every series tile; never a mark on an unaired series
/// (bug: discovery offered one) and always a way back from Stopped (bug: only
/// Continue watching had one). The lists below are written out by hand: the
/// table is the spec, not a second copy of the rule.
struct SeriesMenuPropertyTests {
    typealias Item = SeriesMenu.Item

    /// Which surfaces are which, as the inventory sorts them (12 Dec).
    private enum Group { case inProgress, ticket, discovery }

    private static let groups: [SeriesMenu.Surface: Group] = [
        .upNext: .inProgress, .inProgressLane: .inProgress, .watchingShelf: .inProgress,
        .thisWeek: .ticket, .comingUp: .ticket, .calendar: .ticket,
        .poster: .discovery, .leadTile: .discovery, .premiereTicket: .discovery, .moreGenre: .discovery, .bingeWall: .discovery,
        .ifYouLiked: .discovery, .searchCell: .discovery, .careerRow: .discovery,
        .careerUpcomingRow: .discovery, .personSeriesRow: .discovery, .libraryShelf: .discovery,
    ]

    fileprivate enum Case: String, CaseIterable {
        case notStarted, onWatchlist, started, startedOnWatchlist, allWatched, unaired, unairedStarted
        case nextDisabled, stopped, stoppedAllWatched, snoozed, favourite, ticketNotOut, signedOut

        var state: SeriesMenu.State {
            switch self {
            case .notStarted: .init()
            case .onWatchlist: .init(onWatchlist: true)
            case .started: .init(started: true, nextCode: "S02E05")
            case .startedOnWatchlist: .init(started: true, onWatchlist: true, nextCode: "S02E05")
            case .allWatched: .init(started: true, allWatched: true)
            case .unaired: .init(aired: false, episodeAired: false)
            case .unairedStarted: .init(started: true, aired: false, episodeAired: false, nextCode: "S01E01")
            case .nextDisabled: .init(started: true, nextDisabled: true, nextCode: "S02E05")
            case .stopped: .init(started: true, stopped: true, nextCode: "S03E05")
            case .stoppedAllWatched: .init(started: true, allWatched: true, stopped: true)
            // Snoozed and waiting to binge are the Remote's: the menu is a
            // started series'.
            case .snoozed: .init(started: true, nextCode: "S02E05")
            case .favourite: .init(started: true, favourite: true, nextCode: "S02E05")
            case .ticketNotOut: .init(started: true, episodeAired: false, nextCode: "S02E05")
            case .signedOut: .init(signedIn: false)
            }
        }
    }

    /// The menu off the viewer's own surfaces (discovery), signed in.
    private static let discovery: [Case: [Item]] = [
        .notStarted: [.markSeries, .watchlist(on: false), .favourite(on: false), .share],
        .onWatchlist: [.markSeries, .watchlist(on: true), .favourite(on: false), .share],
        .started: [.markNext(code: "S02E05"), .favourite(on: false), .share],
        .startedOnWatchlist: [.markNext(code: "S02E05"), .watchlist(on: true), .favourite(on: false), .share],
        .allWatched: [.favourite(on: false), .share],
        .unaired: [.watchlist(on: false), .favourite(on: false), .share],
        .unairedStarted: [.favourite(on: false), .share],
        .nextDisabled: [.favourite(on: false), .share],
        .stopped: [.watchingAgain, .favourite(on: false), .share],
        .stoppedAllWatched: [.watchingAgain, .favourite(on: false), .share],
        .snoozed: [.markNext(code: "S02E05"), .favourite(on: false), .share],
        .favourite: [.markNext(code: "S02E05"), .favourite(on: true), .share],
        // Off tickets an episode's word never holds the mark back.
        .ticketNotOut: [.markNext(code: "S02E05"), .favourite(on: false), .share],
        .signedOut: [.signIn, .share],
    ]

    /// The viewer's in-progress surfaces: Open Remote after the step.
    private static let inProgress: [Case: [Item]] = [
        .notStarted: [.markSeries, .openRemote, .watchlist(on: false), .favourite(on: false), .share],
        .onWatchlist: [.markSeries, .openRemote, .watchlist(on: true), .favourite(on: false), .share],
        .started: [.markNext(code: "S02E05"), .openRemote, .favourite(on: false), .share],
        .startedOnWatchlist: [.markNext(code: "S02E05"), .openRemote, .watchlist(on: true), .favourite(on: false), .share],
        .allWatched: [.openRemote, .favourite(on: false), .share],
        .unaired: [.openRemote, .watchlist(on: false), .favourite(on: false), .share],
        .unairedStarted: [.openRemote, .favourite(on: false), .share],
        .nextDisabled: [.openRemote, .favourite(on: false), .share],
        .stopped: [.watchingAgain, .openRemote, .favourite(on: false), .share],
        .stoppedAllWatched: [.watchingAgain, .openRemote, .favourite(on: false), .share],
        .snoozed: [.markNext(code: "S02E05"), .openRemote, .favourite(on: false), .share],
        .favourite: [.markNext(code: "S02E05"), .openRemote, .favourite(on: true), .share],
        .ticketNotOut: [.markNext(code: "S02E05"), .openRemote, .favourite(on: false), .share],
        .signedOut: [],
    ]

    /// Tickets: as in progress, but the mark waits for the ticket's episode.
    private static let ticket: [Case: [Item]] = inProgress.merging([
        .ticketNotOut: [.openRemote, .favourite(on: false), .share],
    ]) { $1 }

    private static func expected(_ group: Group, _ state: Case) -> [Item]? {
        switch group {
        case .discovery: discovery[state]
        case .inProgress: inProgress[state]
        case .ticket: ticket[state]
        }
    }

    @Test func everySurfaceHasAGroup() {
        #expect(Set(Self.groups.keys) == Set(SeriesMenu.Surface.allCases))
    }

    @Test(arguments: SeriesMenu.Surface.allCases, Case.allCases)
    fileprivate func theMenuIsTheTablesList(_ surface: SeriesMenu.Surface, _ state: Case) throws {
        let group = try #require(Self.groups[surface])
        let expected = try #require(Self.expected(group, state), "\(state) has no row")
        let items = SeriesMenu.items(on: surface, state.state)

        #expect(items == expected, "\(surface) · \(state)")
        // At most four, plus Open Remote.
        #expect(items.count <= 5, "\(surface) · \(state): \(items.count) keys")
        #expect(items.filter { $0 != .openRemote }.count <= 4, "\(surface) · \(state)")
        // Share wherever a series tile has a menu.
        #expect(items.isEmpty || items.contains(.share), "\(surface) · \(state): no Share")
        // Never a mark on a series, or a ticket's episode, not out yet.
        let notOut = !state.state.aired || (surface.isTicket && !state.state.episodeAired)
        if notOut {
            #expect(!items.contains { if case .markNext = $0 { true } else { $0 == .markSeries } }, "\(surface) · \(state): a mark")
        }
        // Stopped always offers the way back.
        if state.state.stopped, state.state.signedIn {
            #expect(items.first == .watchingAgain, "\(surface) · \(state)")
        }
    }

    /// Dividers: the step (and the Remote), the lists, then Share.
    @Test func sectionsSplitTheStepTheListsAndShare() {
        #expect(SeriesMenu.sections(on: .upNext, Case.started.state) == [
            [.markNext(code: "S02E05"), .openRemote],
            [.favourite(on: false)],
            [.share],
        ])
        #expect(SeriesMenu.sections(on: .poster, Case.signedOut.state) == [[.signIn], [.share]])
    }

    /// Titles are short and never carry a code: the episode is the mark's
    /// second line (owner, 12 Dec: one line at the default type size).
    @Test func titlesAreShortAndTheCodeIsTheSubtitle() {
        let items = [
            Item.markSeries, .markNext(code: "S02E05"), .markNext(code: nil), .watchingAgain,
            .watchlist(on: false), .watchlist(on: true), .favourite(on: false), .favourite(on: true),
            .share, .openRemote, .signIn,
        ]
        #expect(items.map(\.label) == [
            "Mark as watched", "Mark watched", "Mark watched", "Watching again",
            "Watchlist", "Watchlist", "Favourite", "Favourite",
            "Share", "Open Remote", "Sign in to track",
        ])
        #expect(items.map(\.subtitle) == [nil, "S02E05", "Next episode", nil, nil, nil, nil, nil, nil, nil, nil])
        for label in items.map(\.label) {
            #expect(!label.contains("\n"))
            #expect(label.range(of: #"S\d+E\d+"#, options: .regularExpression) == nil, "\(label): a code in the title")
            #expect(!label.lowercased().contains("show"), "\(label): series, never show")
        }
    }

    // MARK: - The state from what the device holds

    private func me(_ name: String, _ change: (inout SeriesMe) -> Void = { _ in }) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/\(name).json"))
        change(&me)
        return me
    }

    private func state(
        on surface: SeriesMenu.Surface = .poster,
        me: SeriesMe?,
        airedHint: Bool = true,
        stoppedHint: Bool = false,
        watched: Set<Int> = [],
        inProgress: Set<Int> = [],
        watchlist: Set<Int> = []
    ) -> SeriesMenu.State {
        SeriesMenu.State(
            signedIn: true,
            seriesID: 1,
            on: surface,
            me: me,
            watchlistIds: watchlist,
            inProgressIds: inProgress,
            watchedIds: watched,
            airedHint: airedHint,
            stoppedHint: stoppedHint
        )
    }

    /// Bug (12 Dec): a discovery tile offered "Mark whole series watched" on
    /// a series not out yet.
    @Test func anUnairedSeriesHasNoMarkWhereverItIsPressed() throws {
        let unaired = try me("new") { $0.airedCount = 0 }
        for surface in SeriesMenu.Surface.allCases {
            let items = SeriesMenu.items(on: surface, state(on: surface, me: unaired))
            #expect(!items.contains(.markSeries), "\(surface)")
            let hinted = SeriesMenu.items(on: surface, state(on: surface, me: nil, airedHint: false))
            #expect(!hinted.contains(.markSeries), "\(surface): the tile's word")
        }
        // The member's state outranks the tile's word.
        #expect(SeriesMenu.items(on: .poster, state(me: try me("new"), airedHint: false)).first == .markSeries)
    }

    /// Bug (12 Dec): discovery ignored the Remote's disabled next key.
    @Test func aDisabledNextKeyHidesTheMark() throws {
        let disabled = try me("partway") { $0.remote.next.disabled = true }
        for surface in SeriesMenu.Surface.allCases {
            #expect(!SeriesMenu.items(on: surface, state(on: surface, me: disabled)).contains { $0.label.hasPrefix("Mark") }, "\(surface)")
        }
    }

    /// Bug (12 Dec): only Continue watching could take a series off Stopped.
    @Test func aStoppedSeriesComesBackFromEveryTile() throws {
        let stopped = try me("stopped")
        for surface in SeriesMenu.Surface.allCases {
            #expect(SeriesMenu.items(on: surface, state(on: surface, me: stopped)).first == .watchingAgain, "\(surface)")
        }
        // A Stopped shelf tile whose series was never opened: the shelf's word.
        #expect(SeriesMenu.items(on: .libraryShelf, state(on: .libraryShelf, me: nil, stoppedHint: true)).first == .watchingAgain)
    }

    @Test func snoozedHasNoUnsnoozeAndMarksTheNextEpisode() throws {
        let snoozed = try me("partway") { $0.remote.snooze.latched = true }
        #expect(SeriesMenu.items(on: .upNext, state(on: .upNext, me: snoozed)) == [
            .markNext(code: "S03E05"), .openRemote, .favourite(on: true), .share,
        ])
    }

    @Test func aTicketMarksOnlyOnceItsEpisodeIsOut() throws {
        let partway = try me("partway")
        #expect(SeriesMenu.items(on: .thisWeek, state(on: .thisWeek, me: partway, airedHint: false)).first == .openRemote)
        #expect(SeriesMenu.items(on: .thisWeek, state(on: .thisWeek, me: partway, airedHint: true)).first == .markNext(code: "S03E05"))
    }

    @Test func withoutTheMembersStateHomesSetsDecide() {
        #expect(SeriesMenu.items(on: .poster, state(me: nil, watched: [1])) == [.favourite(on: false), .share])
        #expect(SeriesMenu.items(on: .poster, state(me: nil, inProgress: [1])) == [.markNext(code: nil), .favourite(on: false), .share])
        #expect(SeriesMenu.items(on: .poster, state(me: nil, watchlist: [1])).contains(.watchlist(on: true)))
    }
}
