import Artwork
import Core
import SwiftUI

/// A row of posters (Home's Top Picks and Hidden gems, a series'
/// Recommendations): edge to edge with the next one peeking, a poster
/// pushing its series and zooming out of it.
struct PosterRow: View {
    struct Item: Identifiable {
        let id: Int
        let poster: String
        let title: String
        /// The series' colour, the ground its page zooms in on ('' for none).
        var color = ""
        var hasAired = true
        /// A numbered row's place (the web's `RankedTile`): its numeral
        /// stands behind the poster's left edge.
        var rank: Int?
    }

    let items: [Item]
    /// Tells this row's tiles apart from another row's of the same series.
    let source: String

    @Environment(\.displayScale) private var displayScale
    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?
    @State private var prefetch = RowPrefetch()

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        EdgeRow(onTilesShow: tilesShow) {
            ForEach(items) { item in
                let tile = PosterTile(
                    id: item.id,
                    poster: item.poster,
                    title: item.title,
                    source: source,
                    color: item.color,
                    hasAired: item.hasAired,
                    isWatched: watched.contains(item.id),
                    width: item.rank == nil ? nil : pose.rankedTile * pose.rankedPosterShare
                )
                if let rank = item.rank {
                    RankedPoster(rank: rank, tile: pose.rankedTile, posterShare: pose.rankedPosterShare) { tile }
                } else {
                    tile
                }
            }
        }
        .onScrollVisibilityChange(threshold: 0.01) { shows in
            prefetch.rowShows(shows, addresses: addresses, displayScale: displayScale)
        }
        .onDisappear { prefetch.stop() }
    }

    private func tilesShow(_ ids: [Int]) {
        let indices = ids.compactMap { id in items.firstIndex { $0.id == id } }
        prefetch.tilesShow(indices, addresses: addresses, displayScale: displayScale)
    }

    /// The addresses the tiles will draw.
    private var addresses: [URL?] {
        items.map { Picture.address($0.poster, slot: .poster, pose: pose, displayScale: displayScale) }
    }
}

/// One poster at the pose's width and radius (TOKENS.md, Poster tile).
/// Its row reads the watched set once and hands each tile its answer: a
/// tile reading it would copy the set and walk the store's placed series
/// per tile, and redraw on every change to it.
struct PosterTile: View {
    let id: Int
    let poster: String
    let title: String
    let source: String
    var color = ""
    var hasAired = true
    var isWatched = false
    /// A width of the caller's (a card's or a grid's column); the pose's
    /// row width otherwise.
    var width: CGFloat?
    /// A film (a person's Known for): muted as the web draws it
    /// (`saturate(.75) brightness(.85)`) and opening nothing, as the app has
    /// no film pages.
    var film = false
    /// A card's own corner (Go deeper's 8); the pose's otherwise.
    var radius: CGFloat?

    @Environment(\.pose) private var pose

    var body: some View {
        if film {
            art
                .saturation(0.75)
                .colorMultiply(Color(white: 0.85))
                .accessibilityElement()
                .accessibilityLabel(title)
        } else {
            let route = SeriesRoute(id: id, source: source, color: color, hasAired: hasAired)
            NavigationLink(value: route) {
                art
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
            .seriesContextMenu(
                SeriesMenuTile(id: id, title: title, poster: poster, color: color, hasAired: hasAired),
                on: .poster,
                in: .rect(cornerRadius: radius ?? pose.posterRadius)
            )
            .accessibilityLabel(isWatched ? "\(title), Watched" : title)
        }
    }

    private var art: some View {
        PosterArt(poster: poster, title: title, isWatched: isWatched, width: width, radius: radius)
    }
}

/// A poster tile's art without its link: the poster at the tile's width
/// and corner, its Watched badge and soft shadow. `PosterTile` wraps it in
/// the series link; the welcome's grids in their own answer.
struct PosterArt: View {
    let poster: String
    let title: String
    var isWatched = false
    var width: CGFloat?
    var radius: CGFloat?

    @Environment(\.pose) private var pose
    @Environment(\.redactionReasons) private var redactionReasons
    /// The poster or its placeholder art is drawn (opaque), so the shadow
    /// shows; over the loading frame the live shadow fell on almost nothing.
    @State private var artDrawn = false

    var body: some View {
        let tileWidth = width ?? pose.posterWidth
        let corner = radius ?? pose.posterRadius
        let size = TileShadow.posterSize(width: tileWidth)
        // A missing poster draws its placeholder art at once, unless the
        // whole page is a redacted ghost.
        let showsShadow = artDrawn || (poster.isEmpty && !redactionReasons.isGhost)
        return Picture(
            poster,
            .poster,
            radius: corner,
            title: title,
            onLoad: { _ in artDrawn = true },
            onFailure: { artDrawn = true }
        )
        .frame(width: tileWidth)
        .overlay(alignment: .topLeading) {
            if isWatched {
                WatchedBadge(compact: tileWidth < 120)
                    .padding(Spacing.s8)
            }
        }
        // The web's soft tile shadow, not the deep one a few pages set.
        .tileShadow(size: size, radius: corner, shows: showsShadow)
    }
}
