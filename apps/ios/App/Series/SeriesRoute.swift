import SwiftUI

/// A push to a series page, zooming out of the tile that opened it. `source`
/// tells two tiles of one series apart (a row and a recommendation, two
/// Spotlight slides); `color` is the tile's API colour, so the page's ground
/// is the series' own from the zoom's first frame, before its answer lands.
struct SeriesRoute: Hashable {
    let id: Int
    var source = ""
    var color = ""
    var backdrop = ""
    var season: Int?
    var episode: Int?
    /// `true` when the opening tile's series has already aired (or is unknown);
    /// `false` for known unreleased series so the loading skeleton never reserves
    /// a `PromptGhost`.
    var hasAired = true
    /// `true` uses the zoom-from-tile transition (tiles, posters, cards, and
    /// open buttons); `false` uses the standard navigation push/pop (full-bleed
    /// Spotlight slides).
    var zoom = true
}

extension EnvironmentValues {
    /// The namespace series tiles zoom from, set by `seriesNavigation()`.
    @Entry var seriesZoom: Namespace.ID?
    /// The opening tile's API colour: the series page's ground until its
    /// own answer gives one.
    @Entry var seriesGroundHint = ""
    /// The opening tile's backdrop URL (when the source already drew it, e.g.
    /// Spotlight), so the hero art stays continuous on frame 0 of a push.
    @Entry var seriesBackdropHint = ""
    /// Whether the opening tile's series has aired (`true` when unknown).
    @Entry var seriesHasAiredHint = true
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
                let screen = SeriesScreen(id: route.id, initialSeason: route.season, initialEpisode: route.episode)
                    .environment(\.seriesZoom, zoom)
                    .environment(\.seriesGroundHint, route.color)
                    .environment(\.seriesBackdropHint, route.backdrop)
                    .environment(\.seriesHasAiredHint, route.hasAired)
                if route.zoom {
                    // Tiles, posters, cards and open buttons grow out of their
                    // source and shrink back into it.
                    screen.navigationTransition(.zoom(sourceID: route, in: zoom))
                } else {
                    // Full-bleed Spotlight slides use the standard push/pop.
                    screen
                }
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
