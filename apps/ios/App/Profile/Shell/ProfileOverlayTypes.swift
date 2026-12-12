import Core
import Foundation

/// The one overlay a profile screen shows at a time, in every Duo pose.
enum ProfileOverlay: @MainActor DuoOverlay {
    case series(SeriesOverlay)
    case calendarDay(ProfileCalendarDayTarget)
    /// A Library list's Filter: Find, Status, Sort and Reset in one sheet.
    case libraryFilter
    /// History's Filter in the Library: Came from, Jump to and Reset.
    case historyFilter
    /// Calendar's Filter: its months and No date yet.
    case calendarMonths
    /// Your year's Filter: the series' sort and the years.
    case statsYears
    /// A member's Circle's Filter: Following or Followers.
    case circleFilter

    var id: String {
        switch self {
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        case let .calendarDay(target): "calendar-\(target.date)"
        case .libraryFilter: "library-filter"
        case .historyFilter: "history-filter"
        case .calendarMonths: "calendar-months"
        case .statsYears: "stats-years"
        case .circleFilter: "circle-filter"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case let .series(overlay): overlay.wideForm
        case .calendarDay: .popover
        case .libraryFilter, .historyFilter, .calendarMonths, .statsYears, .circleFilter: .sheet
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case let .series(overlay): overlay.cardStyle
        case .calendarDay: ClosedCardStyle(sizing: .fit)
        case .libraryFilter, .historyFilter, .calendarMonths, .statsYears, .circleFilter: ClosedCardStyle(sizing: .expandable)
        }
    }

    /// A picker's card title.
    var pickerTitle: String {
        switch self {
        case .libraryFilter, .historyFilter, .calendarMonths, .statsYears, .circleFilter: "Filter"
        case .series, .calendarDay: ""
        }
    }
}

struct ProfileCalendarDayTarget: Identifiable, Equatable {
    let date: String
    let anchorFrame: CGRect

    var id: String { date }
}
