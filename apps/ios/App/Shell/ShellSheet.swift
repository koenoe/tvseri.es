import Foundation

/// The one overlay the shell shows at a time (HIG Sheets: one overlay at a time).
enum ShellSheet: @MainActor DuoOverlay {
    case settings
    /// A series' watch history, asked for from Search.
    case series(SeriesOverlay)
    /// Sign-in with no scene behind it, or the other ways to sign in.
    case signIn(SignInOverlay)

    var id: String {
        switch self {
        case .settings: "settings"
        case let .series(overlay): "series-\(overlay.id.uuidString)"
        case .signIn(.signIn): "sign-in"
        case .signIn(.otherWays): "other-ways"
        }
    }

    var wideForm: DuoWideForm {
        switch self {
        case .settings: .modal
        case let .series(overlay): overlay.wideForm
        // A short task's card, centred and fitted (`SignInForms.panel`):
        // never the pane right of the fold, which left it mostly empty.
        case .signIn(.signIn): .modal
        // Open wide the line opens its own popover, as the season menu's.
        case .signIn(.otherWays): .none
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .settings: ClosedCardStyle(sizing: .large, bleeds: true)
        case let .series(overlay): overlay.cardStyle
        case .signIn: ClosedCardStyle(sizing: .fit)
        }
    }
}
