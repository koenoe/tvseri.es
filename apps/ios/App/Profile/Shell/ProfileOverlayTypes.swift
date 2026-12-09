import Core
import Foundation

/// The one overlay a profile screen shows at a time, in every Duo pose.
enum ProfileOverlay: @MainActor DuoOverlay {
    case series(SeriesOverlay)
    case calendarDay(ProfileCalendarDayTarget)
    case libraryStatus
    case historyCameFrom
    case historyJump
    case statsYears

    var id: String {
        switch self {
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        case let .calendarDay(target): "calendar-\(target.date)"
        case .libraryStatus: "library-status"
        case .historyCameFrom: "history-came-from"
        case .historyJump: "history-jump"
        case .statsYears: "stats-years"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case let .series(overlay): overlay.wideForm
        case .calendarDay: .popover
        case .libraryStatus, .historyCameFrom, .historyJump, .statsYears: .sheet
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case let .series(overlay): overlay.cardStyle
        case .calendarDay, .libraryStatus: ClosedCardStyle(sizing: .fit)
        case .historyCameFrom, .historyJump, .statsYears: ClosedCardStyle(sizing: .expandable)
        }
    }

    /// A picker's card title.
    var pickerTitle: String {
        switch self {
        case .libraryStatus: "Status"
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
