import Artwork
import Core
import SwiftUI

/// A series that premiered this week, whole on its picture (the web's
/// `ReleaseTile`): the backdrop shaded in its own colour, the series' poster
/// in the corner, and its title art and facts beside it. Nothing under it.
struct ReleaseTile: View {
    let tile: Home.Tile
    let layout: ReleaseTileLayout
    /// Its row's answer: the row reads the watched set once (`PosterRow`).
    let isWatched: Bool

    @Environment(\.kitWide) private var isWide
    @Environment(\.redactionReasons) private var redaction
    /// How much the viewer's type grows a line of the written title.
    @ScaledMetric(relativeTo: .title2) private var titleScale: CGFloat = 1

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: NewThisWeekRow.source, color: tile.color, hasAired: tile.inferredHasAired())
        let shape = RoundedRectangle(cornerRadius: ReleaseTileLayout.corner)
        NavigationLink(value: route) {
            Group {
                if redaction.isGhost { Color.white.opacity(0.05) } else { art }
            }
            .frame(width: layout.size.width, height: layout.size.height)
            .overlay(alignment: .bottomLeading) { foot }
            .overlay(alignment: .topLeading) {
                if isWatched {
                    WatchedBadge().padding(Spacing.s8)
                }
            }
            .clipShape(shape)
            // The picture reaches past it.
            .contentShape(shape)
            .overlay(shape.strokeBorder(.white.opacity(redaction.isGhost ? 0 : 0.1), lineWidth: 1))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(
            SeriesMenuTile(id: tile.id, title: tile.title, poster: tile.poster, color: tile.color, hasAired: route.hasAired),
            on: .newThisWeek,
            in: shape
        )
        .accessibilityLabel(Text(verbatim: spoken))
    }

    private var art: some View {
        let ink = Color(cgColor: PictureInk.of(tile.color))
        return Picture(tile.backdrop, .hero, slot: .card)
            .background(ink)
            .overlay { TitleArtShade(layers: [.foot(wide: isWide)], ink: ink) }
    }

    private var foot: some View {
        HStack(alignment: .bottom, spacing: layout.gap) {
            Picture(tile.poster, .poster, radius: Spacing.s8, title: tile.title)
                .frame(width: layout.poster.width, height: layout.poster.height)
                .tileShadow(size: layout.poster, radius: Spacing.s8, shows: !redaction.isGhost)
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HeldTitleArt(tile: tile, variant: .card, cap: tile.logo.isEmpty ? writtenBox : layout.logoBox)
                MetaRow(items: facts)
            }
            .frame(width: layout.textWidth, alignment: .leading)
        }
        .padding(layout.inset)
    }

    /// Two lines of the written title, over all the picture leaves it.
    private var writtenBox: CGSize {
        let line = TitleArt.Variant.card.token.spec(wide: isWide).lineHeight * titleScale
        return CGSize(width: layout.textWidth, height: line * 2)
    }

    /// Genre, network, how much is out: the server's words, a step brighter
    /// than on the page, as they stand on a picture.
    private var facts: [MetaItem] {
        tile.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph, color: .white.opacity(0.8)) }
    }

    private var spoken: String {
        ([tile.title] + tile.facts + (isWatched ? ["Watched"] : [])).joined(separator: ", ")
    }
}

/// A New this week tile's sizes, from its row's width (the web's
/// `row-tiles-picture` and `new-this-week/layout.ts`): closed 3:2 and the row
/// less 40, so the next one peeks, at most 340; on the open Duo 440 at 16:9.
struct ReleaseTileLayout: Equatable {
    static let corner: CGFloat = 14

    let size: CGSize
    let poster: CGSize
    /// The poster and the words from the picture's edges.
    let inset: CGFloat
    /// Between the poster and the words.
    let gap: CGFloat
    /// The Card's logo box, no wider than the picture leaves it.
    let logoBox: CGSize

    /// `row`: from the page margin to the window's edge.
    init(row: CGFloat, pose: Pose) {
        let isOpen = pose != .closed
        let width = isOpen ? 440 : max(Self.narrowest, min(row - 40, 340))
        size = CGSize(width: width, height: (isOpen ? width * 9 / 16 : width * 2 / 3).rounded())
        poster = isOpen ? CGSize(width: 80, height: 120) : CGSize(width: 56, height: 84)
        inset = isOpen ? Spacing.s20 : Spacing.s16
        gap = isOpen ? Spacing.s20 : Spacing.s12
        let logo = isOpen ? CGSize(width: 220, height: 56) : CGSize(width: 180, height: 44)
        logoBox = CGSize(width: min(logo.width, width - poster.width - gap - inset * 2), height: logo.height)
    }

    /// What the logo and the facts have beside the poster.
    var textWidth: CGFloat { size.width - poster.width - gap - inset * 2 }

    /// Before the row is measured, and in a window too narrow to be one.
    private static let narrowest: CGFloat = 240
}
