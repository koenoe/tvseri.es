import Core
import Foundation

/// Active overlay presented from any Profile screen across all 3 Duo poses.
enum ProfileOverlay: Identifiable, Equatable {
    case remote(ProfileRemoteTarget)
    case history(ProfileHistoryTarget)
    case calendarDay(ProfileCalendarDayTarget)
    case libraryStatus
    /// The Library's Filter: Status and Sort in one sheet.
    case libraryFilter
    case historyCameFrom
    case historyJump
    case statsYears

    var id: String {
        switch self {
        case let .remote(target): "remote-\(target.id.uuidString)"
        case let .history(target): "history-\(target.id.uuidString)"
        case let .calendarDay(target): "calendar-\(target.date)"
        case .libraryStatus: "library-status"
        case .libraryFilter: "library-filter"
        case .historyCameFrom: "history-came-from"
        case .historyJump: "history-jump"
        case .statsYears: "stats-years"
        }
    }
}

struct ProfileCalendarDayTarget: Identifiable, Equatable {
    let date: String
    let anchorFrame: CGRect

    var id: String { date }
}

struct ProfileRemoteTarget: Identifiable, Equatable {
    let id = UUID()
    let seriesID: Int
    let title: String
    let anchorFrame: CGRect
    let page: SeriesPage
    let fallbackSeries: Series

    var resolvedSeries: Series { page.series ?? fallbackSeries }

    static func == (lhs: ProfileRemoteTarget, rhs: ProfileRemoteTarget) -> Bool {
        lhs.id == rhs.id
    }
}

struct ProfileHistoryTarget: Identifiable, Equatable {
    let id = UUID()
    let page: SeriesPage
    let fallbackSeries: Series

    var resolvedSeries: Series { page.series ?? fallbackSeries }

    static func == (lhs: ProfileHistoryTarget, rhs: ProfileHistoryTarget) -> Bool {
        lhs.id == rhs.id
    }
}
