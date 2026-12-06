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

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        VStack(alignment: stacked ? .center : .leading, spacing: Spacing.s8) {
            VStack(alignment: stacked ? .center : .leading, spacing: Spacing.s8) {
                NavigationLink(value: SeriesRoute(id: tile.id, source: PickDeck.source, color: tile.color)) {
                    Text(verbatim: tile.title)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                        .multilineTextAlignment(stacked ? .center : .leading)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isHeader)
                MetaRow(items: facts)
                if !stacked, !tile.line.isEmpty {
                    MetaRow(items: [MetaItem(text: tile.line, glyph: .trending13)])
                }
            }
            .id(tile.id)
            .transition(.opacity)
            HStack(spacing: Spacing.s8) {
                WatchlistCapsule(title: tile.title)
                if let roll {
                    Button(action: roll) {
                        Label(.rollAgain, glyph: .variantDice16, bold: legibility == .bold)
                            .kitFont(.bodySm, weight: .medium)
                            .lineLimit(1)
                    }
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.capsule)
                    .tint(.white)
                }
            }
            .padding(.top, Spacing.s16)
        }
        .frame(maxWidth: .infinity, alignment: stacked ? .center : .leading)
    }

    /// `pickMeta`: year, seasons, genre with the meta icons.
    private var facts: [MetaItem] {
        let glyphs: [Glyph] = [.calendar13, .season13, .tag13]
        return zip(tile.facts.prefix(3), glyphs).map { MetaItem(text: $0, glyph: $1) }
    }
}
