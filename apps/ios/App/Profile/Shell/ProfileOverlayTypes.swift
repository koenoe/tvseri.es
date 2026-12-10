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
    case statsYears

    var id: String {
        switch self {
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        case let .calendarDay(target): "calendar-\(target.date)"
        case .libraryFilter: "library-filter"
        case .historyFilter: "history-filter"
        case .statsYears: "stats-years"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case let .series(overlay): overlay.wideForm
        case .calendarDay: .popover
        case .libraryFilter, .historyFilter, .statsYears: .sheet
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case let .series(overlay): overlay.cardStyle
        case .calendarDay: ClosedCardStyle(sizing: .fit)
        case .libraryFilter, .historyFilter, .statsYears: ClosedCardStyle(sizing: .expandable)
        }
    }

    /// A picker's card title.
    var pickerTitle: String {
        switch self {
        case .libraryFilter, .historyFilter: "Filter"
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
