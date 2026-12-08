import Foundation

/// Destination sections inside the signed-in member's You area (matching web's
/// Overview, Library, Calendar, Circle, History, Stats).
enum YouSection: String, CaseIterable, Identifiable, Hashable {
    case overview
    case library
    case calendar
    case circle
    case history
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
        case .overview: "person.crop.circle"
        case .library: "books.vertical"
        case .calendar: "calendar"
        case .circle: "person.2"
        case .history: "clock.arrow.circlepath"
        case .stats: "chart.bar"
        }
    }
}
