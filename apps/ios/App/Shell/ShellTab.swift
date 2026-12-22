import Core
import SwiftUI

/// Where one tab is: the pages on its stack, and which of them are a
/// member's Library or Settings. The shell holds one a tab, so a fold, a
/// turn and a tab switch leave it as it was.
@Observable @MainActor
final class ShellTab {
    let tab: AppTab
    /// The members' Libraries on its stack.
    let members = MemberLibraries()
    /// Your Library's stack is its own (`LibraryNavigation.path`: a push puts
    /// its menu away), Home's and Discover's are here.
    private let library: LibraryNavigation?
    private var stack = NavigationPath()
    /// Settings on the stack: one at most, on top of what it was opened
    /// from. Read when something is pressed, so nothing draws on it.
    @ObservationIgnored private var settings: (place: SettingsPlace, depth: Int)?

    init(_ tab: AppTab, library: LibraryNavigation? = nil) {
        self.tab = tab
        self.library = library
    }

    var path: NavigationPath {
        get { library?.path ?? stack }
        set {
            if let library { library.path = newValue } else { stack = newValue }
        }
    }

    /// How deep Settings is, nil when it isn't on the stack.
    var settingsDepth: Int? { settings?.depth }

    /// The path changed (Back, a swipe): forgets the Settings it no longer has.
    func depthChanged(to depth: Int) {
        if let settings, settings.depth >= depth { self.settings = nil }
    }

    /// Pushes Settings; the one already on top goes there instead (the
    /// passkey offer's Add a passkey, pressed over Settings).
    func openSettings(_ navigation: SettingsNavigation, toast: ToastCenter) {
        if let settings, path.count == settings.depth + 1 {
            settings.place.navigation = navigation
            return
        }
        let place = SettingsPlace(navigation: navigation, toast: toast)
        settings = (place, path.count)
        path.append(SettingsRoute(place: place))
    }

    func openMember(_ username: String, signedIn: Bool) {
        members.open(username, signedIn: signedIn, on: Bindable(self).path)
    }

    /// Signed out, Settings goes with the session, and what came over it.
    func leaveSettings() {
        if let settings { pop(to: settings.depth) }
    }

    /// The tab tapped again: Home's and Discover's stacks go back to their
    /// root, as the system's do; your Library's page column loses Settings
    /// and what came with a member's Library, and keeps your own place below.
    func popToRoot() {
        if library == nil {
            path = NavigationPath()
        } else if let depth = [members.firstDepth, settings?.depth].compactMap(\.self).min() {
            pop(to: depth)
        }
    }

    private func pop(to depth: Int) {
        if path.count > depth { path.removeLast(path.count - depth) }
    }
}

/// The shell's three tabs' places. Search has none: it opens over the tab on
/// show.
@MainActor
struct ShellPlaces {
    let home = ShellTab(.home)
    let discover = ShellTab(.discover)
    let library: ShellTab
    let navigation: LibraryNavigation

    init(navigation: LibraryNavigation) {
        self.navigation = navigation
        library = ShellTab(.library, library: navigation)
    }

    subscript(tab: AppTab) -> ShellTab {
        switch tab {
        case .home, .search: home
        case .discover: discover
        case .library: library
        }
    }
}
