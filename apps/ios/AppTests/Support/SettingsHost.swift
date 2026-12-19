import Core
import SwiftUI
@testable import tvseries

/// Settings as a tab has it: its page pushed on a stack, at `navigation`,
/// under the shell's toasts. `stack` is a test's to pop it from.
struct SettingsHost: View {
    @Bindable var stack: SettingsStack
    let toast: ToastCenter

    init(navigation: SettingsNavigation, toast: ToastCenter = ToastCenter()) {
        self.init(stack: SettingsStack(SettingsPlace(navigation: navigation, toast: toast)), toast: toast)
    }

    init(stack: SettingsStack, toast: ToastCenter = ToastCenter()) {
        self.stack = stack
        self.toast = toast
    }

    var body: some View {
        NavigationStack(path: $stack.path) {
            Color(.ground).ignoresSafeArea().settingsNavigation()
        }
        .overlay { ToastOverlay(center: toast) }
    }
}

@Observable @MainActor
final class SettingsStack {
    var path: NavigationPath

    init(_ place: SettingsPlace) {
        path = NavigationPath([SettingsRoute(place: place)])
    }
}

extension LibraryNavigation {
    /// Your Library with Settings open on it, for a test in the whole shell
    static func withSettings(_ place: SettingsPlace) -> LibraryNavigation {
        let navigation = LibraryNavigation()
        navigation.path.append(SettingsRoute(place: place))
        return navigation
    }
}
