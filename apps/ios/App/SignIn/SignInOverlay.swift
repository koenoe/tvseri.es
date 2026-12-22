/// The shell's one overlay: the no-scene prompt ("Sign in": Apple, then every
/// other way as a row) or the scene line's list of the other ways.
enum SignInOverlay: @MainActor DuoOverlay {
    case signIn
    case otherWays

    var id: Self { self }

    var wideForm: DuoWideForm {
        switch self {
        // A short task's card, centred and fitted (`SignInForms.panel`):
        // never the pane right of the fold, which left it mostly empty.
        case .signIn: .modal
        // Open wide the line opens its own popover, as the season menu's.
        case .otherWays: .none
        }
    }

    var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
}
