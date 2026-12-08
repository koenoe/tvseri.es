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
                NavigationLink(value: SeriesRoute(id: tile.id, source: PickDeck.source, color: tile.color, backdrop: tile.backdrop, hasAired: tile.inferredHasAired())) {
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
                EqualSizeButtons(axis: .horizontal, spacing: Spacing.s12) {
                    buttons
                }
                EqualSizeButtons(axis: .vertical, spacing: Spacing.s8) {
                    buttons
                }
            }
            .padding(.top, Spacing.s16)
        }
        .frame(maxWidth: .infinity, alignment: stacked ? .center : .leading)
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

    /// `pickMeta`: year, seasons, genre with the meta icons.
    private var facts: [MetaItem] {
        tile.metaItems
    }
}

/// Gives every button child identical width and height (taking the max ideal
/// dimensions across all children) along either a horizontal or vertical stack.
/// Reports exact natural total width horizontally so `ViewThatFits` cleanly
/// switches to `.vertical` when the horizontal pair doesn't fit.
struct EqualSizeButtons: Layout {
    let axis: Axis
    let spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard !subviews.isEmpty else { return .zero }
        let cell = cellSize(for: subviews)
        let count = CGFloat(subviews.count)
        switch axis {
        case .horizontal:
            let totalWidth = cell.width * count + spacing * max(0, count - 1)
            return CGSize(width: totalWidth, height: cell.height)
        case .vertical:
            let width = proposal.width.map { min(cell.width, $0) } ?? cell.width
            let totalHeight = cell.height * count + spacing * max(0, count - 1)
            return CGSize(width: width, height: totalHeight)
        }
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        let cell = cellSize(for: subviews)
        let width = min(cell.width, bounds.width)
        let childProposal = ProposedViewSize(width: width, height: cell.height)
        switch axis {
        case .horizontal:
            var x = bounds.minX
            for subview in subviews {
                subview.place(at: CGPoint(x: x, y: bounds.minY), proposal: childProposal)
                x += width + spacing
            }
        case .vertical:
            var y = bounds.minY
            for subview in subviews {
                subview.place(at: CGPoint(x: bounds.minX, y: y), proposal: childProposal)
                y += cell.height + spacing
            }
        }
    }

    private func cellSize(for subviews: Subviews) -> CGSize {
        var maxWidth: CGFloat = 0
        var maxHeight: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            maxWidth = max(maxWidth, size.width)
            maxHeight = max(maxHeight, size.height)
        }
        return CGSize(width: maxWidth, height: maxHeight)
    }
}
