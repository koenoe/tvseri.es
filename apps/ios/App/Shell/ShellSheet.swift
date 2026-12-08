import Core
import Foundation

struct ShellHistoryTarget: Identifiable, Equatable {
    let id = UUID()
    let page: SeriesPage
    let fallbackSeries: Series

    var resolvedSeries: Series { page.series ?? fallbackSeries }

    static func == (lhs: ShellHistoryTarget, rhs: ShellHistoryTarget) -> Bool {
        lhs.id == rhs.id
    }
}

/// The one overlay the shell shows at a time (HIG Sheets: one overlay at a time).
enum ShellSheet: Identifiable, Equatable {
    case settings
    case history(ShellHistoryTarget)

    var id: String {
        switch self {
        case .settings: "settings"
        case let .history(target): "history-\(target.id.uuidString)"
        }
    }
}
