import CoreGraphics

/// A pressed picture on its way from its tile (0) to the whole wall (1): it
/// is cut the same way at both ends, so nothing jumps as it leaves or lands.
/// Pure, so it can be caught and turned round at any moment.
public struct BingeCardFlight: Equatable, Sendable {
    /// The whole wall, the gaps at its sides left out.
    public let card: CGRect
    public let tile: CGRect
    /// The card's part the picture ends on, from its top.
    public let part: CGRect
    /// The picture's own size over that part: 16:9, filling it.
    public let picture: CGSize

    public init(tile: CGRect, card: CGRect, part: Double = 1) {
        self.tile = tile
        self.card = card
        self.part = CGRect(x: card.minX, y: card.minY, width: card.width, height: card.height * part)
        picture = Self.filling(self.part.size)
    }

    private static func filling(_ size: CGSize) -> CGSize {
        let width = max(size.width, size.height * 16 / 9)
        return CGSize(width: width, height: width * 9 / 16)
    }

    /// What shows of the card, in the wall's points.
    public func clip(_ grown: Double) -> CGRect {
        CGRect(
            x: tile.minX + (card.minX - tile.minX) * grown,
            y: tile.minY + (card.minY - tile.minY) * grown,
            width: tile.width + (card.width - tile.width) * grown,
            height: tile.height + (card.height - tile.height) * grown
        )
    }

    /// The picture's scale: it fills what shows at both ends.
    public func scale(_ grown: Double) -> Double {
        let start = Self.filling(tile.size).width / picture.width
        return start + (1 - start) * grown
    }

    /// The picture's middle from its part's.
    public func offset(_ grown: Double) -> CGSize {
        CGSize(width: (tile.midX - part.midX) * (1 - grown), height: (tile.midY - part.midY) * (1 - grown))
    }

    /// The card covers the tile's own words at once, and gives them back
    /// as it lands.
    public static func cover(_ grown: Double) -> Double { min(1, max(0, grown / 0.08)) }

    /// The card's words and buttons, together, once the picture nearly fills
    /// the wall.
    public static func words(_ grown: Double) -> Double { min(1, max(0, (grown - 0.6) / 0.35)) }
}
