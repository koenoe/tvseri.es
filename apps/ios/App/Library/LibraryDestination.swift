import Core
import SwiftUI

/// Every place the Library tab leads to: one row of the hub's menu each, plus
/// a member's profile pushed from Circle or Search. Shared by the hub (the
/// split view, its menu and the list screens) and the pages in
/// `App/Library/Pages/`; `LibraryDestinationView` maps each case to its view.
enum LibraryDestination: Hashable {
    case overview
    case watching
    case watchlist
    case finished
    case favourites
    case stopped
    case calendar
    case history
    case circle
    case year
    case member(String)

    /// The menu's rows, in the web's tab order (`tabs.ts`: Overview,
    /// Calendar, Library, History, Circle, Stats), the shelves standing in
    /// for Library (LIBRARY-STRUCTURE-10DEC).
    static let menu: [LibraryDestination] = [
        .overview, .calendar, .watching, .watchlist, .finished, .favourites, .stopped,
        .history, .circle, .year,
    ]

    var title: String {
        switch self {
        case .overview: "Overview"
        case .watching: "Watching"
        case .watchlist: "Watchlist"
        case .finished: "Finished"
        case .favourites: "Favourites"
        case .stopped: "Stopped"
        case .calendar: "Calendar"
        case .history: "History"
        case .circle: "Circle"
        case .year: "Your year"
        case let .member(username): "@\(username)"
        }
    }

    /// The menu row's glyph: the app's own set, as the prototype draws it.
    var glyph: Glyph {
        switch self {
        case .overview: .overview18
        case .watching: .play16
        case .watchlist: .bookmark13
        case .finished: .complete16
        case .favourites: .heart16
        case .stopped: .stop16
        case .calendar: .calendarDays18
        case .history: .history18
        case .circle: .users16
        case .year: .stats18
        case .member: .userRound22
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
