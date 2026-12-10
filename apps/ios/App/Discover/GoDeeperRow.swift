import Core
import SwiftUI

/// Go deeper (the web's `GoDeeper` at phone width): a row of cards, each
/// from a series in the favourites to a network or a theme it belongs to.
/// The two names head the card, three of the destination's posters under
/// them, and a button opens the destination's landing.
struct GoDeeperRow: View {
    let cards: [Discover.Card]

    @Environment(\.pose) private var pose

    var body: some View {
        EdgeRow {
            ForEach(cards) { card in
                GoDeeperCard(card: card, width: cardWidth)
            }
        }
    }

    /// One card and a peek of the next, as the web's `ROW_TILES.card` on a phone.
    private var cardWidth: CGFloat {
        min(pose.backdropWidth, 400)
    }
}

private struct GoDeeperCard: View {
    let card: Discover.Card
    let width: CGFloat

    var body: some View {
        let inner = width - 2 * Spacing.s20
        let posterWidth = (inner - 2 * 10) / 3
        VStack(alignment: .leading, spacing: Spacing.s16) {
            HStack(alignment: .bottom, spacing: Spacing.s12) {
                names(kicker: card.kicker, name: card.from, token: .title3)
                    .frame(maxWidth: .infinity, alignment: .leading)
                names(kicker: card.kindLabel, name: card.to, token: .body)
                    .padding(.leading, Spacing.s12)
                    .overlay(alignment: .leading) {
                        Rectangle().fill(.white.opacity(0.1)).frame(width: 2)
                    }
            }
            HStack(spacing: 10) {
                ForEach(card.shows.prefix(3)) { show in
                    PosterTile(id: show.id, poster: show.poster, title: show.title, source: "discover-go-deeper", width: posterWidth)
                }
            }
            .frame(height: posterWidth * 3 / 2, alignment: .top)
            if let route = card.target.flatMap(DiscoverRoute.init) {
                NavigationLink(value: route) {
                    CapsuleLabel(verbatim: card.open, glyph: .arrowRight16)
                }
                .buttonStyle(.borderedCapsule())
            }
        }
        .padding(Spacing.s20)
        .frame(width: width, alignment: .leading)
        .cardSurface()
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: "\(card.from), \(card.to)"))
    }

    private func names(kicker: String, name: String, token: KitFont) -> some View {
        VStack(alignment: .leading, spacing: Spacing.iconGap) {
            Text(verbatim: kicker)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
            Text(verbatim: name)
                .kitFont(token, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
        }
    }
}
