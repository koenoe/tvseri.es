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

/// Which level of each tab's stack is Settings: one a tab at most, on top of
/// what it was opened from. Held by the shell, read when something is pressed.
@MainActor
final class SettingsLevels {
    private var levels: [AppTab: (place: SettingsPlace, depth: Int)] = [:]

    /// Pushes Settings on `tab`'s stack; the one already on top goes there
    /// instead (the passkey offer's Add a passkey, pressed over Settings)
    func open(_ navigation: SettingsNavigation, on tab: AppTab, path: Binding<NavigationPath>, toast: ToastCenter) {
        if let level = levels[tab], path.wrappedValue.count == level.depth + 1 {
            level.place.navigation = navigation
            return
        }
        let place = SettingsPlace(navigation: navigation, toast: toast)
        levels[tab] = (place, path.wrappedValue.count)
        path.wrappedValue.append(SettingsRoute(place: place))
    }

    /// The path changed (Back, a swipe): forgets the level it no longer has
    func pathChanged(on tab: AppTab, count: Int) {
        if let level = levels[tab], level.depth >= count { levels[tab] = nil }
    }

    /// What a reselected tab pops down to
    func depth(on tab: AppTab) -> Int? { levels[tab]?.depth }
}

extension View {
    /// Makes a tab's stack push Settings: on its root, beside
    /// `seriesNavigation()`
    func settingsNavigation() -> some View {
        navigationDestination(for: SettingsRoute.self) { SettingsScreen(place: $0.place) }
    }
}
