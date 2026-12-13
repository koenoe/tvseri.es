import Foundation

/// The one overlay the shell shows at a time (HIG Sheets: one overlay at a time).
enum ShellSheet: @MainActor DuoOverlay {
    case settings
    /// A series' watch history, asked for from Search.
    case series(SeriesOverlay)
    /// A service's sign-in page, opened from Settings' Connected apps (or
    /// Home's Get started): Settings makes way for it and is back after.
    case connectionSignIn(ConnectionSignInTarget)

    var id: String {
        switch self {
        case .settings: "settings"
        case let .connectionSignIn(target): "connection-sign-in-\(target.id.uuidString)"
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case .settings, .connectionSignIn: .modal
        case let .series(overlay): overlay.wideForm
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .settings, .connectionSignIn: ClosedCardStyle(sizing: .large)
        case let .series(overlay): overlay.cardStyle
        }
    }
}
