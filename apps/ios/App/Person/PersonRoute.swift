import SwiftUI

/// A person's page, pushed on the stack it opened from: a series' cast, a
/// face's menu, Search, a collaborator or a family link.
struct PersonRoute: Hashable {
    let id: Int
    /// The name the opening face or cell already drew: the page's title on
    /// its first frame.
    var name = ""
}

private struct OpenPersonKey: EnvironmentKey {
    static let defaultValue: (@MainActor @Sendable (PersonRoute) -> Void)? = nil
}

extension EnvironmentValues {
    /// Opens a person from inside one of a page's overlays (the cast sheet,
    /// a face's menu): the page closes the overlay, then pushes the person
    /// on its own stack (decision 6, PERSON-10DEC). nil where nothing can.
    var openPerson: (@MainActor @Sendable (PersonRoute) -> Void)? {
        get { self[OpenPersonKey.self] }
        set { self[OpenPersonKey.self] = newValue }
    }
}

extension View {
    /// Pushes person pages on this stack: every stack that pushes series
    /// pages does (`seriesNavigation()`), as each page opens the other.
    func personNavigation() -> some View {
        navigationDestination(for: PersonRoute.self) { route in
            PersonScreen(route: route)
        }
    }

    /// A page that can open a person from one of its overlays: the overlay
    /// closes (`close`), and once it's gone (`closed` turns true) the person
    /// is pushed on the page's stack.
    func opensPeople(closed: Bool, close: @escaping () -> Void) -> some View {
        modifier(OpensPeople(closed: closed, close: close))
    }
}

private struct OpensPeople: ViewModifier {
    let closed: Bool
    let close: () -> Void

    @State private var pushed: PersonRoute?
    @State private var waiting: PersonRoute?

    func body(content: Content) -> some View {
        content
            .environment(\.openPerson) { route in
                if closed {
                    pushed = route
                } else {
                    // The next screen comes once the overlay has gone, never
                    // after a fixed wait (DESIGN.md, Sheets).
                    waiting = route
                    close()
                }
            }
            .onChange(of: closed) { _, isClosed in
                guard isClosed, let route = waiting else { return }
                waiting = nil
                pushed = route
            }
            .navigationDestination(item: $pushed) { route in
                PersonScreen(route: route)
            }
    }
}
