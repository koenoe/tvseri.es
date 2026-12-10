import SwiftUI

extension View {
    /// Makes a stack outside Discover push the landings a series page links
    /// to, as the web's do from every page: the hero's genres, Information's
    /// country, languages and network, Storyline's keywords, What's on's
    /// "All on HBO". A landing pushed here runs as in Discover, its chips
    /// pushing on this stack (`DiscoverNavigator` on `path`). Put it on the
    /// stack's root beside `seriesNavigation()`; Discover's own stack
    /// declares these destinations itself (`DiscoverRoot`).
    func landingNavigation(path: Binding<NavigationPath>) -> some View {
        modifier(LandingNavigation(path: path))
    }
}

private struct LandingNavigation: ViewModifier {
    let path: Binding<NavigationPath>
    @State private var navigator = DiscoverNavigator()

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
            }
            .onAppear { navigator.attach(path) }
    }
}
