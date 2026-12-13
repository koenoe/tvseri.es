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
        // As Synopsis and I'm up to…: the pane right of the fold.
        case .signIn(.signIn): .inspector
        // Open wide the line opens its own popover, as the season menu's.
        case .signIn(.otherWays): .none
        }
    }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .settings: ClosedCardStyle(sizing: .large)
        case let .series(overlay): overlay.cardStyle
        case .signIn: ClosedCardStyle(sizing: .fit)
        }
    }
}
