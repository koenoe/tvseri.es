import CoreGraphics

/// A pressed picture on its way from its tile (0) to the whole wall (1): it
/// lies the same way at both ends, so nothing jumps as it leaves or lands.
/// Pure, so it can be caught and turned round at any moment.
public struct BingeCardFlight: Equatable, Sendable {
    /// The whole wall, the gaps at its sides left out.
    public let card: CGRect
    public let tile: CGRect
    /// The card's own picture.
    public let picture: BingePicture
    /// The tile's, where the card's shape draws the other: it lies over the
    /// card's own and gives way to it.
    public let passing: BingePicture?

    public init(tile: CGRect, card: CGRect, hasPoster: Bool) {
        self.tile = tile
        self.card = card
        picture = .drawn(in: card.size, hasPoster: hasPoster)
        let left = BingePicture.drawn(in: tile.size, hasPoster: hasPoster)
        passing = left == picture ? nil : left
    }

    /// What shows of the card, in the wall's points.
    public func clip(_ grown: Double) -> CGRect { Self.between(tile, card, grown) }

    /// Where a picture lies, in the wall's points: as its tile has it, then
    /// as the card does.
    public func frame(of picture: BingePicture, _ grown: Double) -> CGRect {
        Self.between(picture.frame(in: tile), picture.frame(in: card), grown)
    }

    private static func between(_ from: CGRect, _ to: CGRect, _ grown: Double) -> CGRect {
        let left = 1 - grown
        return CGRect(
            x: from.minX * left + to.minX * grown,
            y: from.minY * left + to.minY * grown,
            width: from.width * left + to.width * grown,
            height: from.height * left + to.height * grown
        )
    }

    /// The card covers the tile's own words at once, and gives them back
    /// as it lands.
    public static func cover(_ grown: Double) -> Double { min(1, max(0, grown / 0.08)) }

    /// The card's words and buttons, together, once the picture nearly fills
    /// the wall.
    public static func words(_ grown: Double) -> Double { min(1, max(0, (grown - 0.6) / 0.35)) }

    /// What darkens the card under its words: its tile has none of it.
    public static func shade(_ grown: Double) -> Double { min(1, max(0, grown / 0.7)) }

    /// The tile's picture over the card's own.
    public static func passing(_ grown: Double) -> Double { min(1, max(0, 1 - grown / 0.9)) }
}
