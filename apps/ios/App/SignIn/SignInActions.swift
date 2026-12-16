import SwiftUI

/// Where sign-in starts, set once by the shell over every tab: `ask` shows
/// the no-scene "Sign in" prompt (Apple, then every other way as a row),
/// `openOtherWays` the sign-in scene line's sheet of the other ways. Every
/// control that asks a signed-out viewer to sign in calls `ask`, so Apple
/// is offered wherever sign-in starts.
struct SignInActions: Equatable {
    /// Who answers (the shell's presenter, an overlay host's hand-off): two
    /// values from one owner are equal, so a body that sets them again
    /// (an overlay host's, as its overlays come and go) never redraws what
    /// reads them. Closures can't be compared.
    var owner: ObjectIdentifier?
    var ask: @MainActor () -> Void
    var openOtherWays: @MainActor () -> Void

    static func == (lhs: SignInActions, rhs: SignInActions) -> Bool {
        lhs.owner == rhs.owner
    }
}

extension EnvironmentValues {
    /// No-ops outside the shell (previews, isolated snapshot hosts).
    @Entry var signInActions = SignInActions(ask: {}, openOtherWays: {})
}
