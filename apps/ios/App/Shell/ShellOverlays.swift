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
    /// Search goes first, and each opening starts `navigation` afresh.
    static func openSettings(
        at section: SettingsSection?,
        connectedApp: String? = nil,
        navigation: inout SettingsNavigation,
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
        navigation = fresh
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
