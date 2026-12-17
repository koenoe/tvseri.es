/// Cards drawn in the order first given, for as long as the viewer stays on
/// the page (the web's `StableOrder`): the server orders them by state in
/// each answer, and a refresh (a sync landing, a Disconnect) must not move
/// a card under the finger. The next visit takes the new order. A card not
/// seen before goes last; the divider ("More you can connect") keeps its
/// first place too, and is left out at either end.
public enum StableOrder {
    public enum Item: Hashable, Sendable {
        case card(String)
        case divider
    }

    /// An answer's items: its cards, the divider before the card at `more`
    public static func items(cards: [String], more: Int?) -> [Item] {
        var items = cards.map(Item.card)
        if let more, more >= 0, more <= items.count {
            items.insert(.divider, at: more)
        }
        return items
    }

    /// `items` in `firstSeen`'s order, new ones last, a divider at either
    /// end left out
    public static func arrange(_ items: [Item], firstSeen: [Item]) -> [Item] {
        let present = Set(items)
        let seen = Set(firstSeen)
        let order = firstSeen.filter(present.contains) + items.filter { !seen.contains($0) }
        return order.enumerated().compactMap { index, item in
            item == .divider && (index == 0 || index == order.count - 1) ? nil : item
        }
    }
}
