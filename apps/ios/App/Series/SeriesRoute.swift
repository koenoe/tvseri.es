import Core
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

/// `openSeriesRoute`'s push, a struct as `OpenSettingsAction` (an
/// environment value can't be a bare closure).
struct OpenSeriesRouteAction {
    let open: @MainActor (SeriesRoute) -> Void

    @MainActor func callAsFunction(_ route: SeriesRoute) {
        open(route)
    }
}

extension EnvironmentValues {
    /// Pushes a series on the stack beneath an overlay: a calendar day's
    /// popover, card or sheet is drawn outside that stack, where a
    /// `NavigationLink` has nothing to push on (owner, 10 Dec: its tickets
    /// did nothing). Set by the Library over its overlays; nil elsewhere.
    @Entry var openSeriesRoute: OpenSeriesRouteAction?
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
    /// Makes a navigation stack push series pages, and person pages (each
    /// opens the other): put it on the stack's root, inside
    /// `landingNavigation(path:)`, whose navigator it hands to every page it
    /// pushes (their overlays push a person through it).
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

    /// Runs `warm` when this tile's button is pressed (its `TileButton`),
    /// after any press a view around it listens for: what the tap or the
    /// long press reads first is read into memory while the finger is down
    /// (`AppModel.restore`), so its first frame never reads the disk. A
    /// `seriesZoomSource` inside it takes the press instead, and warms the
    /// series itself.
    func warmsOnPress(_ warm: @escaping @MainActor () -> Void) -> some View {
        modifier(WarmOnPress(warm: warm))
    }
}

private struct WarmOnPress: ViewModifier {
    let warm: @MainActor () -> Void
    @Environment(\.tilePress) private var outer

    func body(content: Content) -> some View {
        content.environment(\.tilePress, TilePress { pressed in
            outer?.changed(pressed)
            if pressed { warm() }
        })
    }
}

private struct SeriesNavigation: ViewModifier {
    @Namespace private var zoom
    /// The stack's, from `landingNavigation(path:)` around this. A pushed
    /// page gets the stack's environment, not its root's, so each
    /// destination is handed it, as the series' `seriesZoom`.
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    func body(content: Content) -> some View {
        content
            .environment(\.seriesZoom, zoom)
            .navigationDestination(for: SeriesRoute.self) { route in
                let screen = SeriesScreen(id: route.id, initialSeason: route.season, initialEpisode: route.episode)
                    .environment(navigator)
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
            .navigationDestination(for: PersonRoute.self) { route in
                PersonScreen(route: route)
                    .environment(navigator)
            }
    }
}

/// Every series tile passes through here, so here its page starts loading
/// on the press, not the push: the series' read and the device's copies are
/// on their way while the finger is still down (`SeriesPage.prefetch`).
/// The press comes from the tile's button style (`TilePress`).
private struct SeriesZoomSource: ViewModifier {
    let route: SeriesRoute
    @Environment(\.seriesZoom) private var zoom
    @Environment(AppModel.self) private var model: AppModel?
    @State private var prefetch: Task<Void, Never>?

    /// How long a lifted press keeps its read for the page to join: the push
    /// takes a frame or two, and a read the page joined outlives this.
    private static let grace: Duration = .milliseconds(300)

    func body(content: Content) -> some View {
        Group {
            if let zoom {
                content.matchedTransitionSource(id: route, in: zoom)
            } else {
                content
            }
        }
        .environment(\.tilePress, TilePress(changed: pressChanged))
    }

    private func pressChanged(_ pressed: Bool) {
        if pressed { begin() } else { release() }
    }

    private func begin() {
        guard let model else { return }
        prefetch?.cancel()
        let id = route.id
        prefetch = Task { await SeriesPage.prefetch(id, region: Locale.appRegion, model: model) }
    }

    /// Lifted by a tap, or taken by a scroll or the context menu (the style
    /// can't tell which): the read stops after the grace unless the page has
    /// joined it (`ScreenLoader`'s in-flight read ends only when nobody
    /// waits on it).
    private func release() {
        guard let task = prefetch else { return }
        prefetch = nil
        Task {
            try? await Task.sleep(for: Self.grace)
            task.cancel()
        }
    }
}
