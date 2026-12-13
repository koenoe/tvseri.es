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
    /// `focusing` is the service whose Connected apps card opens once the
    /// page's answer is in (a sync note's own pick).
    static func openSettings(
        at section: SettingsSection?,
        focusing service: String? = nil,
        navigation: inout SettingsNavigation,
        connectedApps: ConnectedAppsPlace,
        search: SearchState,
        overlays: OverlayPresenter<ShellSheet>,
        reduceMotion: Bool
    ) {
        if search.isOpen {
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                search.close()
            }
        }
        var fresh = SettingsNavigation()
        if let section { fresh.open(section) }
        navigation = fresh
        connectedApps.reset(focusing: service)
        overlays.open(.settings)
    }

    /// A service's sign-in ended: whether Settings is back at the service's
    /// card. After a link always; after a back-out or a failure only when
    /// Settings made way for the sign-in; never when the session ended under
    /// it, as that closed Settings too.
    static func settingsReturn(after outcome: ConnectionSignIn.Outcome, overSettings: Bool, signedIn: Bool) -> Bool {
        guard signedIn else { return false }
        return switch outcome {
        case .linked: true
        case .cancelled, .failed: overSettings
        }
    }
}
