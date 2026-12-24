import Core
import SwiftUI

/// The pick's words (the board's column, the web's `PickResult`): the
/// title in title1, the year · seasons · genre line, then 16 lower Watchlist
/// and Roll again, 8 apart, centred under the deck. A roll crossfades the
/// words.
struct PickResult: View {
    let tile: Home.Tile
    /// `nil` with one card: nothing to roll to.
    let roll: (() -> Void)?

    var body: some View {
        VStack(spacing: Spacing.s8) {
            VStack(spacing: Spacing.s8) {
                NavigationLink(value: SeriesRoute(id: tile.id, source: PickDeck.source, color: tile.color, backdrop: tile.backdrop, hasAired: tile.inferredHasAired())) {
                    Text(verbatim: tile.title)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.center)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isHeader)
                // UI tests find the pick by it: the deck is hidden from
                // VoiceOver, and the card has no visible heading.
                .accessibilityIdentifier("pick-one")
                MetaRow(items: tile.metaItems, alignment: .center)
            }
            .id(tile.id)
            .transition(.opacity)
            ViewThatFits(in: .horizontal) {
                EqualColumns(spacing: Spacing.s8) {
                    buttons
                }
                .fixedSize()
                EqualColumns(axis: .vertical, spacing: Spacing.s8) {
                    buttons
                }
            }
            .padding(.top, Spacing.s16)
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var buttons: some View {
        WatchlistCapsule(seriesID: tile.id, title: tile.title, fullWidth: true)
        if let roll {
            Button(action: roll) {
                CapsuleLabel(title: .rollAgain, glyph: .variantDice16)
            }
            .buttonStyle(.borderedCapsule(minWidth: WatchlistCapsule.smMinWidth, fullWidth: true))
        }
    }
}
