import SwiftUI

/// A push to a series page, zooming out of the tile that opened it. `source`
/// tells two tiles of one series apart (a row and a recommendation, two
/// Spotlight slides); `color` is the tile's API colour, so the page's ground
/// is the series' own from the zoom's first frame, before its answer lands.
struct SeriesRoute: Hashable {
    let id: Int
    var source = ""
    var color = ""
}

extension EnvironmentValues {
    /// The namespace series tiles zoom from, set by `seriesNavigation()`.
    @Entry var seriesZoom: Namespace.ID?
    /// The opening tile's API colour: the series page's ground until its
    /// own answer gives one.
    @Entry var seriesGroundHint = ""
}

extension View {
    /// Makes a navigation stack push series pages: put it on the stack's root.
    func seriesNavigation() -> some View {
        modifier(SeriesNavigation())
    }

    /// Marks a tile as the place its series page zooms out of and back into.
    /// One rule for every entrance (DESIGN.md, Motion): tiles, posters, cards
    /// and the Spotlight's whole slide; the ID is the route, unique per row
    /// and series.
    func seriesZoomSource(_ route: SeriesRoute) -> some View {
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
                    // tile, and drag down shrinks it back. Its ground is the
                    // tile's colour from the first frame, so the push and the
                    // pop crossfade between two grounds rather than flash.
                    .navigationTransition(.zoom(sourceID: route, in: zoom))
                    .environment(\.seriesZoom, zoom)
                    .environment(\.seriesGroundHint, route.color)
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
