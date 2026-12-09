import Foundation

/// The one overlay the shell shows at a time (HIG Sheets: one overlay at a time).
enum ShellSheet: @MainActor DuoOverlay {
    case settings
    /// A series' watch history, asked for from Search.
    case series(SeriesOverlay)

    var id: String {
        switch self {
        case .settings: "settings"
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case .settings: .sheet
        case let .series(overlay): overlay.wideForm
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .settings: ClosedCardStyle(sizing: .large)
        case let .series(overlay): overlay.cardStyle
        }
    }
}
