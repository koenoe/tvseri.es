import Core
import SwiftUI

/// New this week's lead (the board's 501 × 282 tile, the web's `LeadTile`):
/// the backdrop with its title art at the foot (`TitleArt` tile, size L),
/// then 10 below, the meta line: the genre, and what premiered when in the
/// premiere tickets' words and pink ("Series premiere · Dec 1"). No title
/// line and no rank: the art names it, the Spotlight ranks.
struct LeadTile: View {
    let tile: Home.Tile
    let size: CGSize
    /// Its row's answer: the row reads the watched set once (`PosterRow`).
    let isWatched: Bool

    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: NewThisWeekRow.source, color: tile.color, hasAired: tile.inferredHasAired())
        let watched = model?.phase == .signedIn && isWatched
        // The web's caption stack gap (`gap-2.5`, 10, off the scale).
        VStack(alignment: .leading, spacing: 10) {
            NavigationLink(value: route) {
                TileArt(backdrop: tile.backdrop, logo: tile.logo, title: tile.title, style: .lead(width: size.width))
                    .frame(width: size.width, height: size.height)
                    .overlay(alignment: .topLeading) {
                        if watched {
                            WatchedBadge()
                                .padding(Spacing.s12)
                        }
                    }
                    .clipShape(.rect(cornerRadius: 12))
                    // The picture rim (`k-backdrop::after`): 1 pt white/10.
                    .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.1), lineWidth: 1))
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
            .seriesContextMenu(
                SeriesMenuTile(id: tile.id, title: tile.title, color: tile.color, hasAired: route.hasAired),
                on: .leadTile,
                in: .rect(cornerRadius: 12)
            )
            .accessibilityLabel(tile.title)
            MetaRow(items: facts)
                .frame(width: size.width, alignment: .leading)
        }
    }

    /// `LeadMeta`: the genres fact with its icon, calendar + the premiere
    /// words in light pink, icon and all, as production draws them.
    private var facts: [MetaItem] {
        var items: [MetaItem] = []
        if let genre = tile.meta.first(where: { $0.kind == .genres }), !genre.text.isEmpty {
            items.append(MetaItem(text: genre.text, glyph: genre.icon.glyph))
        }
        if !tile.label.isEmpty {
            // The whole item in light pink, icon too (MetaItem `tone="pink"`).
            items.append(MetaItem(text: tile.label, glyph: .calendar13, color: .pinkLight))
        }
        return items
    }
}
