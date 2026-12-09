import Foundation

/// Destination sections inside the signed-in member's You area (matching web's
/// Overview, Calendar, Library, History, Circle, Stats order).
enum YouSection: String, CaseIterable, Identifiable, Hashable {
    case overview
    case calendar
    case library
    case history
    case circle
    case stats

    var id: Self { self }

    var title: String {
        switch self {
        case .overview: "Overview"
        case .library: "Library"
        case .calendar: "Calendar"
        case .circle: "Circle"
        case .history: "History"
        case .stats: "Stats"
        }
    }

    var systemImage: String {
        switch self {
        case .overview: "square.grid.2x2"
        case .library: "books.vertical"
        case .calendar: "calendar"
        case .circle: "person.2"
        case .history: "clock.arrow.circlepath"
        case .stats: "chart.bar"
        }
    }

    /// Web's exact Profile tab glyph (`tabs.ts`): 18 pt when open or wide (16 pt fitted), 20 pt when shut.
    func profileGlyph(expanded: Bool) -> Glyph {
        switch self {
        case .overview: expanded ? .overview18 : .overview20
        case .calendar: expanded ? .calendarDays18 : .calendarDays20
        case .library: expanded ? .library18 : .library20
        case .history: .history18
        case .circle: expanded ? .users18 : .users20
        case .stats: expanded ? .stats18 : .stats20
        }
    }
}
