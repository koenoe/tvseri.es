import SwiftUI

/// Pushes a member's profile (Overview, Calendar, Library, History, Circle, Stats)
/// onto the active tab's navigation stack.
struct MemberRoute: Hashable {
    let username: String
    var initialSection: YouSection = .overview

    init(username: String, initialSection: YouSection = .overview) {
        self.username = username.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
        self.initialSection = initialSection
    }
}

extension View {
    /// Registers `MemberRoute` navigation destinations and injects a `MemberNavigator`
    /// for pushes initiated inside sheets or overlays.
    func memberNavigation(path: Binding<NavigationPath>? = nil) -> some View {
        modifier(MemberNavigation(path: path))
    }
}

private struct MemberNavigation: ViewModifier {
    let path: Binding<NavigationPath>?

    func body(content: Content) -> some View {
        content
            .environment(MemberNavigator { route in
                path?.wrappedValue.append(route)
            })
            .navigationDestination(for: MemberRoute.self) { route in
                MemberProfileScreen(
                    username: route.username,
                    initialSection: route.initialSection
                )
            }
    }
}
