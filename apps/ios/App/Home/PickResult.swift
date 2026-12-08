import Core
import SwiftUI

/// The pick's words (the board's column, the web's `PickResult`): the
/// title in title1, the year · seasons · genre line, the why ("Ended: 6
/// seasons, 86 episodes"), then 16 lower Watchlist and Roll again, 8 apart.
/// Closed and held tall the web's phone card: centred under the deck,
/// without the why. A roll crossfades the words.
struct PickResult: View {
    let tile: Home.Tile
    let stacked: Bool
    /// `nil` with one card: nothing to roll to.
    let roll: (() -> Void)?

    var body: some View {
        VStack(alignment: stacked ? .center : .leading, spacing: Spacing.s8) {
            VStack(alignment: stacked ? .center : .leading, spacing: Spacing.s8) {
                NavigationLink(value: SeriesRoute(id: tile.id, source: PickDeck.source, color: tile.color, backdrop: tile.backdrop)) {
                    Text(verbatim: tile.title)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                        .multilineTextAlignment(stacked ? .center : .leading)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isHeader)
                // UI tests find the pick by it: the deck is hidden from
                // VoiceOver, and the card has no visible heading.
                .accessibilityIdentifier("pick-one")
                MetaRow(items: facts, alignment: stacked ? .center : .leading)
                if !stacked, !tile.line.isEmpty {
                    MetaRow(items: [MetaItem(text: tile.line, glyph: .trending13)])
                }
            }
            .id(tile.id)
            .transition(.opacity)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s12) {
                    WatchlistCapsule(seriesID: tile.id, title: tile.title)
                        .fixedSize()
                    if let roll {
                        Button(action: roll) {
                            CapsuleLabel(title: .rollAgain, glyph: .variantDice16)
                        }
                        .buttonStyle(.borderedCapsule())
                        .fixedSize()
                    }
                }
                VStack(alignment: stacked ? .center : .leading, spacing: Spacing.s8) {
                    WatchlistCapsule(seriesID: tile.id, title: tile.title)
                    if let roll {
                        Button(action: roll) {
                            CapsuleLabel(title: .rollAgain, glyph: .variantDice16)
                        }
                        .buttonStyle(.borderedCapsule())
                    }
                }
            }
            .padding(.top, Spacing.s16)
        }
        .frame(maxWidth: .infinity, alignment: stacked ? .center : .leading)
    }

    /// `pickMeta`: year, seasons, genre with the meta icons.
    private var facts: [MetaItem] {
        tile.metaItems
    }
}
