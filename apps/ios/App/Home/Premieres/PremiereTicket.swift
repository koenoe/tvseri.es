import Artwork
import Core
import SwiftUI

/// One upright Premieres ticket (the web's `PremiereTicket` and
/// `LeadTicket`): a poster, which says the title, or the lead's backdrop with
/// its title art, over a foot torn into a stub and its words. The whole
/// ticket opens the series.
struct PremiereTicket: View {
    let tile: Home.Tile
    let layout: PremiereTicketLayout

    @Environment(\.redactionReasons) private var redaction
    /// The app's day (`DayClock`), so the words move on at UTC midnight.
    @Environment(\.today) private var today

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: PremieresRow.source, color: tile.color, hasAired: tile.inferredHasAired())
        let shape = layout.shape(lead: tile.lead)
        NavigationLink(value: route) {
            Group {
                if redaction.isGhost {
                    // One flat block, as the web's row ghosts.
                    Ghost(shape: RoundedRectangle(cornerRadius: PremiereTicketLayout.corner))
                } else {
                    VStack(spacing: 0) {
                        PremierePicture(tile: tile, layout: layout)
                        PremiereFoot(tile: tile, layout: layout)
                    }
                    .clipShape(shape)
                }
            }
            .frame(width: layout.width(lead: tile.lead), height: layout.height)
            // The picture reaches past it.
            .contentShape(shape)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(
            SeriesMenuTile(id: tile.id, title: tile.title, poster: tile.poster, color: tile.color, hasAired: route.hasAired),
            on: .premiereTicket,
            in: shape
        )
        .accessibilityLabel(Text(verbatim: tile.spokenPremiere(now: today)))
    }
}

/// The ticket's picture: the poster as it is, or the lead's backdrop with its
/// title art on the shade.
private struct PremierePicture: View {
    let tile: Home.Tile
    let layout: PremiereTicketLayout

    /// How much the viewer's type grows a line of the written title.
    @ScaledMetric(relativeTo: .title3) private var titleScale: CGFloat = 1
    @Environment(\.kitWide) private var isWide

    var body: some View {
        let size = CGSize(width: layout.width(lead: tile.lead), height: layout.poster.height)
        Group {
            if tile.lead {
                Picture(tile.backdrop, .hero, slot: .card)
                    .overlay { TileArt.fade(to: 0.56) }
                    .overlay(alignment: .bottomLeading) {
                        HeldTitleArt(tile: tile, variant: .card, cap: tile.logo.isEmpty ? writtenBox : layout.logoBox)
                            .padding(.horizontal, Self.inset)
                            .padding(.bottom, 18)
                    }
            } else {
                Picture(tile.poster, .poster, radius: 0, rim: false, title: tile.title)
            }
        }
        .frame(width: size.width, height: size.height)
        .background(.black.opacity(0.2))
        .overlay {
            // Its lower edge falls outside: a line there would underline the
            // picture against the foot.
            UnevenRoundedRectangle(topLeadingRadius: PremiereTicketLayout.corner, topTrailingRadius: PremiereTicketLayout.corner)
                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                .padding(.bottom, -1)
        }
        .clipped()
    }

    /// Two lines of the written title, over the whole picture.
    private var writtenBox: CGSize {
        let line = TitleArt.Variant.card.token.spec(wide: isWide).lineHeight * titleScale
        return CGSize(width: layout.leadWidth - Self.inset * 2, height: line * 2)
    }

    private static let inset = Spacing.s20
}
