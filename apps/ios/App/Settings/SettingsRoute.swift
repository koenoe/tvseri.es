import Core
import SwiftUI

/// Settings on a tab's stack: one page, from the app-wide gear, the sections
/// and an opened pass places within it, so a fold or a turn changes only its
/// layout (owner, 18 Dec; as a card, a sheet and a panel each form read and
/// drew everything anew).
struct SettingsRoute: Hashable {
    let place: SettingsPlace
}

/// Where the member is in one Settings and what it read: the page's own, for
/// the shell to hand it without reading (as the shell's state every section
/// opened ran all its tabs in the tap's frame: 18 Dec, 35 ms closing a pass)
@Observable @MainActor
final class SettingsPlace {
    var navigation: SettingsNavigation
    let data = SettingsData()
    /// The shell's, which draws it over the tabs
    let toast: ToastCenter?

    init(navigation: SettingsNavigation = SettingsNavigation(), toast: ToastCenter? = nil) {
        self.navigation = navigation
        self.toast = toast
    }
}

extension SettingsPlace: nonisolated Hashable {
    nonisolated static func == (lhs: SettingsPlace, rhs: SettingsPlace) -> Bool { lhs === rhs }
    nonisolated func hash(into hasher: inout Hasher) { hasher.combine(ObjectIdentifier(self)) }
}

extension View {
    /// Makes a tab's stack push Settings: on its root, beside
    /// `seriesNavigation()`
    func settingsNavigation() -> some View {
        navigationDestination(for: SettingsRoute.self) { SettingsScreen(place: $0.place) }
    }
}
