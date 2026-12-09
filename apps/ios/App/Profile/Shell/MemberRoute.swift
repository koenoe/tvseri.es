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
        memberNavigation { route in path?.wrappedValue.append(route) }
    }

    /// The same, for a stack whose pushes go through its owner (the Library's).
    func memberNavigation(push: @escaping (MemberRoute) -> Void) -> some View {
        modifier(MemberNavigation(push: push))
    }
}

private struct MemberNavigation: ViewModifier {
    let push: (MemberRoute) -> Void

    func body(content: Content) -> some View {
        content
            .environment(MemberNavigator(handler: push))
            .navigationDestination(for: MemberRoute.self) { route in
                MemberProfileScreen(
                    username: route.username,
                    initialSection: route.initialSection
                )
            }
    }
}
