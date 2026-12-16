import SwiftUI

/// The history's season cards, loaded or ghosted: one column, or open wide
/// two independent columns at the fold (even seasons left, odd right), so
/// an inline date panel that opens in one never stretches or shifts the
/// other.
struct HistorySeasonColumns<Item, ID: Hashable, Card: View>: View {
    let items: [Item]
    let id: KeyPath<Item, ID>
    let wide: Bool
    /// The left column's width; nil lets it size itself.
    let leadingWidth: CGFloat?
    @ViewBuilder let card: (Item) -> Card

    var body: some View {
        if wide {
            HStack(alignment: .top, spacing: Spacing.foldGap) {
                column(items.enumerated().filter { $0.offset.isMultiple(of: 2) }.map(\.element))
                    .frame(width: leadingWidth, alignment: .top)
                column(items.enumerated().filter { !$0.offset.isMultiple(of: 2) }.map(\.element))
                    .frame(maxWidth: .infinity, alignment: .top)
            }
        } else {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                ForEach(items, id: id) { card($0) }
            }
        }
    }

    private func column(_ items: [Item]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            ForEach(items, id: id) { card($0) }
        }
    }
}
