import Core
import Foundation

/// The one overlay a profile screen shows at a time, in every Duo pose.
enum ProfileOverlay: @MainActor DuoOverlay {
    case series(SeriesOverlay)
    case calendarDay(ProfileCalendarDayTarget)
    case libraryStatus
    /// A Library list's Filter: Find, Status, Sort and Reset in one sheet.
    case libraryFilter
    /// History's Filter in the Library: Came from, Jump to and Reset.
    case historyFilter
    case historyCameFrom
    case historyJump
    case statsYears

    var id: String {
        switch self {
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        case let .calendarDay(target): "calendar-\(target.date)"
        case .libraryStatus: "library-status"
        case .libraryFilter: "library-filter"
        case .historyFilter: "history-filter"
        case .historyCameFrom: "history-came-from"
        case .historyJump: "history-jump"
        case .statsYears: "stats-years"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case let .series(overlay): overlay.wideForm
        case .calendarDay: .popover
        case .libraryStatus, .libraryFilter, .historyFilter, .historyCameFrom, .historyJump, .statsYears: .sheet
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case let .series(overlay): overlay.cardStyle
        case .calendarDay, .libraryStatus: ClosedCardStyle(sizing: .fit)
        case .libraryFilter, .historyFilter, .historyCameFrom, .historyJump, .statsYears: ClosedCardStyle(sizing: .expandable)
        }
    }

    /// A picker's card title.
    var pickerTitle: String {
        switch self {
        case .libraryStatus: "Status"
        case .libraryFilter, .historyFilter: "Filter"
        case .historyCameFrom: "Came from"
        case .historyJump: "Jump to"
        case .statsYears: "Years"
        case .series, .calendarDay: ""
        }
    }
}

struct ProfileCalendarDayTarget: Identifiable, Equatable {
    let date: String
    let anchorFrame: CGRect

    var id: String { date }
}
