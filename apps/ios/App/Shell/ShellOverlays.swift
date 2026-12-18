import Core
import SwiftUI

/// What the shell does to what hangs over its tabs: Search, Settings and a
/// series' history asked for from Search.
@MainActor
enum ShellOverlays {
    /// A tab tap, the tab on show's too, closes Search and forgets its Back
    /// return, and sends Settings or a series' history away with its own
    /// close (owner, 12 Dec: Settings stayed open over Home after a tap on
    /// Home).
    static func tabTapped(search: SearchState, overlays: OverlayPresenter<ShellSheet>) {
        search.close()
        overlays.close()
    }

    /// Settings from its list, or at `section` (Edit profile's Profile):
    /// Search goes first, and each opening starts `place` afresh. Written
    /// before the overlay opens, never held open across it: iOS may draw the
    /// card in that very moment, and it reads the place (1.0 (78), 18 Dec,
    /// open wide: an `inout` here aborted the app at the tap).
    static func openSettings(
        at section: SettingsSection?,
        connectedApp: String? = nil,
        place: SettingsPlace,
        search: SearchState,
        overlays: OverlayPresenter<ShellSheet>,
        reduceMotion: Bool
    ) {
        if search.isOpen {
            withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
                search.close()
            }
        }
        var fresh = SettingsNavigation()
        if let connectedApp {
            fresh.openConnectedApp(connectedApp)
        } else if let section {
            fresh.open(section)
        }
        place.opens(at: fresh)
        overlays.open(.settings)
    }

    /// Sign-in's card or the other ways: Search goes first, as for Settings.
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
