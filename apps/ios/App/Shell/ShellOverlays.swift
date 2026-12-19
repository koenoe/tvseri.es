import Core
import SwiftUI

/// What the shell does to what hangs over its tabs: Search, Sign in and a
/// series' history asked for from Search.
@MainActor
enum ShellOverlays {
    /// A tab tap, the tab on show's too, closes Search and forgets its Back
    /// return, and sends a series' history away with its own close.
    static func tabTapped(search: SearchState, overlays: OverlayPresenter<ShellSheet>) {
        search.close()
        overlays.close()
    }

    /// Sign-in's card or the other ways: Search goes first.
    static func openSignIn(
        _ overlay: SignInOverlay,
        search: SearchState,
        overlays: OverlayPresenter<ShellSheet>,
        reduceMotion: Bool
    ) {
        if search.isOpen {
            withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
                search.close()
            }
        }
        overlays.open(.signIn(overlay))
    }
}
