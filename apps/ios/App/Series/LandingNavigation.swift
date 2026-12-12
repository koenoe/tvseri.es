import SwiftUI

extension View {
    /// Makes a stack outside Discover push the landings a series page links
    /// to, as the web's do from every page: the hero's genres, Information's
    /// country, languages and network, Storyline's keywords, What's on's
    /// "All on HBO". A landing pushed here runs as in Discover, its chips
    /// pushing on this stack (`DiscoverNavigator` on `path`). Put it on the
    /// stack's root beside `seriesNavigation()`. Discover's own stack sets
    /// `onDiscover`, so its crumbs and end cards go back to Discover rather
    /// than to where the landing was opened from.
    func landingNavigation(path: Binding<NavigationPath>, onDiscover: Bool = false) -> some View {
        modifier(LandingNavigation(path: path, onDiscover: onDiscover))
    }
}

private struct LandingNavigation: ViewModifier {
    let path: Binding<NavigationPath>
    @State private var navigator: DiscoverNavigator

    init(path: Binding<NavigationPath>, onDiscover: Bool) {
        self.path = path
        // Attached from the start: a page's first task may push before the
        // root's `onAppear` (Debug's start does).
        let navigator = DiscoverNavigator(onDiscover: onDiscover)
        navigator.attach(path)
        _navigator = State(initialValue: navigator)
    }

    func body(content: Content) -> some View {
        content
            .navigationDestination(for: DiscoverRoute.self) { route in
                Group {
                    switch route {
                    case let .landing(kind, slug):
                        LandingScreen(kind: kind, slug: slug)
                    case let .index(kind):
                        LandingIndexScreen(kind: kind)
                    }
                }
                .environment(navigator)
                .onAppear { navigator.landingAppeared() }
            }
            // The root too: Discover's page scrolls to the section a crumb asks for.
            .environment(navigator)
            .onAppear { navigator.attach(path) }
            .onChange(of: path.wrappedValue.count) { _, count in
                // A stored binding can answer with the path as it was when
                // it was made: a family link's tap read an empty path and
                // its push replaced the stack, so Back fell to the root
                // (11 Dec). Each change hands the navigator this render's.
                navigator.attach(path)
                navigator.stackChanged(to: count)
            }
    }
}
