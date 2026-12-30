import Artwork
import Core
import SwiftUI

/// Go deeper (the web's `GoDeeper` below 1280): a row of cards, each from
/// a trending series to a network or a theme it belongs to. One card at a
/// time closed and held tall, 560 wide open wide. The two names head the
/// card, three of the destination's posters under them, and a button opens
/// the destination's landing.
struct GoDeeperRow: View {
    let cards: [Discover.Card]

    @Environment(\.pose) private var pose
    @State private var width: CGFloat = 0

    var body: some View {
        let pictures = RowPictures(cards) { $0.shows.prefix(3).map { .init($0.poster, .poster) } }
        EdgeRow(spacing: pose == .wide ? Spacing.s24 : Spacing.s12, pictures: pictures) {
            ForEach(Array(cards.enumerated()), id: \.element.id) { index, card in
                GoDeeperCard(card: card, width: cardWidth)
                    .recordsSnapshotFrame(index == 0 ? "lead-row-go-deeper" : "")
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
    }

    /// `row-tiles-card`: the page less its margins on a phone (beside the
    /// side bar closed, so a card ends at it: 336), 560 from 768.
    private var cardWidth: CGFloat {
        guard pose != .wide else { return 560 }
        let page = width > 0 ? width : (pose == .tall ? 669 : 400)
        return max(0, page - 2 * Spacing.page)
    }
}

private struct GoDeeperCard: View {
    let card: Discover.Card
    let width: CGFloat

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        let padding = pose == .wide ? Spacing.s24 : Spacing.s20
        let posterWidth = (width - 2 * padding - 2 * 10) / 3
        let watched = model?.homeViewer.watchedIds ?? []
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
                    PosterTile(
                        id: show.id,
                        poster: show.poster,
                        title: show.title,
                        source: "discover-go-deeper",
                        isWatched: watched.contains(show.id),
                        width: posterWidth,
                        radius: 8
                    )
                }
            }
            .frame(height: posterWidth * 3 / 2, alignment: .top)
            if let target = card.target {
                NavigationLink(value: target) {
                    CapsuleLabel(verbatim: card.open, glyph: .arrowRight16)
                }
                .buttonStyle(.borderedCapsule())
            }
        }
        .padding(padding)
        .frame(width: width, alignment: .leading)
        .cardSurface()
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: "From \(card.from) to \(card.to)"))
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
