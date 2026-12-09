import SwiftUI

/// Observable navigator injected into each tab stack so sheets, search results,
/// and deep links can push a `MemberRoute` cleanly onto the active `NavigationPath`
/// without storing closures in the environment.
@MainActor
@Observable
final class MemberNavigator {
    private let handler: (MemberRoute) -> Void

    init(handler: @escaping (MemberRoute) -> Void) {
        self.handler = handler
    }

    func open(_ route: MemberRoute) {
        handler(route)
    }
}
