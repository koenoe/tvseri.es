import Testing
@testable import Core

struct StableOrderTests {
    private let a = StableOrder.Item.card("a"), b = StableOrder.Item.card("b"), c = StableOrder.Item.card("c")

    @Test func theDividerSitsBeforeTheCardAtMore() {
        #expect(StableOrder.items(cards: ["a", "b", "c"], more: 1) == [a, .divider, b, c])
    }

    /// The bug it fixes: none of the member's, so "More you can connect"
    /// stood above the first card
    @Test func aDividerAtEitherEndIsLeftOut() {
        let first = StableOrder.items(cards: ["a", "b"], more: 0)
        #expect(StableOrder.arrange(first, firstSeen: first) == [a, b])
        let last = StableOrder.items(cards: ["a", "b"], more: 2)
        #expect(StableOrder.arrange(last, firstSeen: last) == [a, b])
    }

    @Test func aNewAnswersOrderMovesNothing() {
        let first = StableOrder.items(cards: ["a", "b", "c"], more: 2)
        // b's sync landed: the server ranks it first now
        let next = StableOrder.items(cards: ["b", "a", "c"], more: 2)
        #expect(StableOrder.arrange(next, firstSeen: first) == [a, b, .divider, c])
    }

    @Test func aCardNotSeenBeforeGoesLast() {
        let first = StableOrder.items(cards: ["a", "b"], more: 1)
        let next = StableOrder.items(cards: ["c", "a", "b"], more: 2)
        #expect(StableOrder.arrange(next, firstSeen: first) == [a, .divider, b, c])
    }

    @Test func aCardThatLeftIsDropped() {
        let first = StableOrder.items(cards: ["a", "b", "c"], more: 1)
        let next = StableOrder.items(cards: ["a", "c"], more: 1)
        #expect(StableOrder.arrange(next, firstSeen: first) == [a, .divider, c])
    }
}
