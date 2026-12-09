import Core
import SwiftUI

/// Every place the Library tab leads to: one row of the hub's menu each, plus
/// a member's profile pushed from Circle or Search. Shared by the hub (the
/// split view, its menu and the list screens) and the pages in
/// `App/Library/Pages/`; `LibraryDestinationView` maps each case to its view.
enum LibraryDestination: Hashable {
    case upNext
    case watching
    case watchlist
    case finished
    case favourites
    case stopped
    case calendar
    case history
    case circle
    case year
    case profile
    case member(String)

    /// The menu's rows, in order (`X-hub-root`); Your profile sits apart at the bottom.
    static let menu: [LibraryDestination] = [
        .upNext, .watching, .watchlist, .finished, .favourites, .stopped,
        .calendar, .history, .circle, .year,
    ]

    var title: String {
        switch self {
        case .upNext: "Up next"
        case .watching: "Watching"
        case .watchlist: "Watchlist"
        case .finished: "Finished"
        case .favourites: "Favourites"
        case .stopped: "Stopped"
        case .calendar: "Calendar"
        case .history: "History"
        case .circle: "Circle"
        case .year: "Your year"
        case .profile: "Your profile"
        case let .member(username): "@\(username)"
        }
    }

    /// The menu row's glyph: the app's own set, as the prototype draws it.
    var glyph: Glyph {
        switch self {
        case .upNext: .tv16
        case .watching: .play16
        case .watchlist: .bookmark13
        case .finished: .complete16
        case .favourites: .heart16
        case .stopped: .stop16
        case .calendar: .calendarDays18
        case .history: .history18
        case .circle: .users16
        case .year: .stats18
        case .profile, .member: .userRound22
        }
    }

    /// The Library shelf a list screen shows; nil for every other page.
    var shelf: ProfileLibrary.Shelf? {
        switch self {
        case .watching: .watching
        case .watchlist: .watchlist
        case .finished: .finished
        case .favourites: .favourites
        case .stopped: .stopped
        default: nil
        }
    }
}
