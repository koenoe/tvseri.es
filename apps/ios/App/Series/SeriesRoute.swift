import SwiftUI

/// A push to a series page, zooming out of the tile that opened it. `source`
/// tells two tiles of one series apart (a row and a recommendation).
struct SeriesRoute: Hashable {
    let id: Int
    var source = ""
}

extension EnvironmentValues {
    /// The namespace series tiles zoom from, set by `seriesNavigation()`.
    @Entry var seriesZoom: Namespace.ID?
}

extension View {
    /// Makes a navigation stack push series pages: put it on the stack's root.
    func seriesNavigation() -> some View {
        modifier(SeriesNavigation())
    }

    /// Marks a tile as the place its series page zooms out of and back into.
    @ViewBuilder func seriesZoomSource(_ route: SeriesRoute) -> some View {
        modifier(SeriesZoomSource(route: route))
    }
}

private struct SeriesNavigation: ViewModifier {
    @Namespace private var zoom

    func body(content: Content) -> some View {
        content
            .environment(\.seriesZoom, zoom)
            .navigationDestination(for: SeriesRoute.self) { route in
                SeriesScreen(id: route.id)
                    // The brief's signature push: the page grows out of the
                    // tile, and drag down shrinks it back.
                    .navigationTransition(.zoom(sourceID: route, in: zoom))
                    .environment(\.seriesZoom, zoom)
            }
    }
}

private struct SeriesZoomSource: ViewModifier {
    let route: SeriesRoute
    @Environment(\.seriesZoom) private var zoom

    func body(content: Content) -> some View {
        if let zoom {
            content.matchedTransitionSource(id: route, in: zoom)
        } else {
            content
        }
    }
}
