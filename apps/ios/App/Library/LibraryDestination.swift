import Core
import SwiftUI

/// Every place a Library leads to, yours or a member's: one row of the
/// menu each. `LibraryDestinationView` maps each case to its page.
enum LibraryDestination: CaseIterable, Hashable {
    /// The landing, the profile's own page (the web's `/u/{name}`): no menu
    /// row; the identity at the menu's head opens it (owner, 10 Dec).
    case overview
    case watching
    /// Caught up on a series still running (the web's `/library/up-to-date`).
    case upToDate
    case watchlist
    case finished
    case favourites
    case stopped
    /// Every series on the profile (the web's `/library/all`): no menu row,
    /// only links open it (a member's "All shared", You both watch's).
    case all
    case calendar
    case history
    case circle
    case year

    /// The menu's rows, in the web's tab order (`tabs.ts`: Calendar,
    /// Library, History, Circle, Stats), the shelves standing in for
    /// Library in the web's shelf order (`LIBRARY_SHELVES`); the landing is
    /// the identity above.
    static let menu: [LibraryDestination] = [
        .calendar, .watching, .upToDate, .watchlist, .stopped, .finished, .favourites,
        .history, .circle, .year,
    ]

    /// The rows a viewer gets: every one signed in, yours or a member's (the
    /// web's `tabs.ts` hides none); signed out only the year, the one
    /// profile page the web serves to everyone (the rest answer 401).
    /// Stopped is left out at 0 unless it's the page shown (the web's
    /// `shelvesFor`, `HIDDEN_AT_ZERO`: an empty one says nothing worth
    /// saying); before any shelf answer counts it, it stays within reach.
    /// Up to date shows at 0 and uncounted too: a row the answer added
    /// pushed every row and the identity's details under it 62 pt down as a
    /// member's landing loaded (12 Dec).
    static func menu(signedIn: Bool, counts: ProfileLibrary.Counts? = nil, shown: LibraryDestination? = nil) -> [LibraryDestination] {
        guard signedIn else { return [.year] }
        return menu.filter { $0 != .stopped || $0 == shown || (counts?.stopped ?? 1) > 0 }
    }

    /// The row's and the page's name. A member's year is the web's tab
    /// name, Stats: "Your year" is yours alone.
    func title(isOwner: Bool) -> String {
        if self == .year, !isOwner { return "Stats" }
        return title
    }

    private var title: String {
        switch self {
        case .overview: "Profile"
        case .watching: "Watching"
        case .upToDate: "Up to date"
        case .watchlist: "Watchlist"
        case .finished: "Finished"
        case .favourites: "Favourites"
        case .stopped: "Stopped"
        case .all: "All series"
        case .calendar: "Calendar"
        case .history: "History"
        case .circle: "Circle"
        case .year: "Your year"
        }
    }

    /// The menu row's glyph: the app's own set, as the prototype draws it.
    var glyph: Glyph {
        switch self {
        // The identity pill leads to it: no row draws this one.
        case .overview: .userRound18
        case .watching: .play16
        // The landing's up-to-date mark (`LandingMarkPair`): the tiles' check
        // would twin Finished's row.
        case .upToDate: .onAir16
        case .watchlist: .bookmark13
        case .finished: .complete16
        case .favourites: .heart16
        case .stopped: .stop16
        case .all: .library18
        case .calendar: .calendarDays18
        case .history: .history18
        case .circle: .users16
        case .year: .stats18
        }
    }

    /// The Library shelf a list screen shows; nil for every other page.
    var shelf: ProfileLibrary.Shelf? {
        switch self {
        case .watching: .watching
        case .upToDate: .upToDate
        case .watchlist: .watchlist
        case .finished: .finished
        case .favourites: .favourites
        case .stopped: .stopped
        case .all: .all
        default: nil
        }
    }

    /// The page a message or a link asks for (`AppPlace`).
    init(_ page: AppPlace.MemberPage) {
        self = switch page {
        case .calendar: .calendar
        case .circle: .circle
        case .history: .history
        case .landing: .overview
        case let .shelf(shelf): LibraryDestination(shelf: shelf)
        case .year: .year
        }
    }

    /// The page of `shelf`; a shelf this build doesn't know opens Watching.
    init(shelf: ProfileLibrary.Shelf) {
        self = Self.allCases.first { $0.shelf == shelf } ?? .watching
    }
}
