import Core
import Foundation

/// The one overlay a profile screen shows at a time, in every Duo pose.
enum ProfileOverlay: @MainActor DuoOverlay {
    case series(SeriesOverlay)
    case calendarDay(ProfileCalendarDayTarget)
    case filter(Filter)

    /// A page's Filter sheet.
    enum Filter: String {
        /// A Library list's: Find, Status and Sort.
        case library
        /// History's: Came from and Jump to.
        case history
        /// Calendar's: its months and No date yet.
        case calendarMonths
        /// Your year's: the series' sort and the years.
        case statsYears
        /// A member's Circle's: Following or Followers.
        case circle
    }

    var id: String {
        switch self {
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        case let .calendarDay(target): "calendar-\(target.date)"
        case let .filter(filter): "filter-\(filter.rawValue)"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case let .series(overlay): overlay.wideForm
        case .calendarDay: .popover
        case .filter: .sheet
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case let .series(overlay): overlay.cardStyle
        case .calendarDay: ClosedCardStyle(sizing: .fit)
        case .filter: ClosedCardStyle(sizing: .expandable)
        }
    }
}

struct ProfileCalendarDayTarget: Identifiable, Equatable {
    let date: String
    let anchorFrame: CGRect

    var id: String { date }
}
