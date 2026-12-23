import CoreGraphics
import Foundation

/// A wall of What to binge: a treemap, each picture as big as the time it
/// takes, with the next shorter wall lying in the bottom left corner of every
/// wall but the first. Of every way to cut the wall the one that suits the
/// pictures best is kept. The web's `layoutWall`, held to it by
/// `contract/rules/binge-wall/layout.json`: ties are settled by order (the
/// first cut wins), so both draw the same rectangles.
public struct BingeWallLayout: Equatable, Sendable {
    public struct Tile: Equatable, Sendable {
        /// Which of the values it draws.
        public let index: Int
        public let frame: CGRect
    }

    /// Where the shorter wall lies; nil on the first.
    public let nest: CGRect?
    public let tiles: [Tile]

    /// Width over height of the poster and the backdrop: past them a picture
    /// runs short or is cropped.
    private static let poster = 2.0 / 3
    private static let backdrop = 16.0 / 9
    /// A poster that runs short leaves bare colour, a cropped backdrop
    /// doesn't: narrow counts for this much more.
    private static let narrow = 1.15

    /// The nest's side along its own strip, as a share of the wall's: smaller
    /// is too small to press, bigger is no corner.
    static let nestLeast = 1.0 / 3
    private static let nestMost = 1.0 / 2

    /// `values` (minutes) as pictures in `size`. `nested`: with room for the
    /// shorter wall in the corner, which needs two pictures to lie between.
    public init(_ values: [Double], in size: CGSize, nested: Bool) {
        // Longest first; a tie keeps the values' own order.
        let items = values.enumerated()
            .map { Item(index: $0.offset, value: $0.element) }
            .sorted { ($1.value, $0.index) < ($0.value, $1.index) }
        self = (nested ? Self.nested(items, size) : nil)
            ?? Self(nest: nil, tiles: Self.cut(items, CGRect(origin: .zero, size: size)).tiles)
    }

    private init(nest: CGRect?, tiles: [Tile]) {
        self.nest = nest
        self.tiles = tiles
    }

    private struct Item {
        let index: Int
        let value: Double
    }

    private static func sum(_ items: [Item]) -> Double {
        items.reduce(0) { $0 + $1.value }
    }

    // MARK: The pictures

    /// Tiles, and how far the worst of them is from its picture's shape.
    private struct Cut {
        var tiles: [Tile] = []
        var worst = Double.infinity
    }

    /// A box cut in two along its width or its height, the first part `share`
    /// of it.
    private static func halves(_ box: CGRect, _ share: Double) -> [(CGRect, CGRect)] {
        let across = box.width * share
        let down = box.height * share
        return [
            (
                CGRect(x: box.minX, y: box.minY, width: across, height: box.height),
                CGRect(x: box.minX + across, y: box.minY, width: box.width - across, height: box.height)
            ),
            (
                CGRect(x: box.minX, y: box.minY, width: box.width, height: down),
                CGRect(x: box.minX, y: box.minY + down, width: box.width, height: box.height - down)
            ),
        ]
    }

    /// `items` (longest first) in `box`, cut in two again and again: every way
    /// tried, the longest always in the first part. At most four pictures, so
    /// at most a few hundred ways.
    private static func cut(_ items: [Item], _ box: CGRect) -> Cut {
        guard let longest = items.first else { return Cut(worst: 0) }
        let rest = Array(items.dropFirst())
        if rest.isEmpty {
            let shape = box.width / box.height
            return Cut(tiles: [Tile(index: longest.index, frame: box)], worst: max(shape / backdrop, (poster / shape) * narrow))
        }
        var best = Cut()
        for split in 0..<((1 << rest.count) - 1) {
            let (first, second) = parts(of: rest, split)
            let share = sum([longest] + first) / sum(items)
            for (one, other) in halves(box, share) {
                let a = cut([longest] + first, one)
                let b = cut(second, other)
                let worst = max(a.worst, b.worst)
                if worst < best.worst { best = Cut(tiles: a.tiles + b.tiles, worst: worst) }
            }
        }
        return best
    }

    /// The items whose place is a bit of `split`, and the others.
    private static func parts(of items: [Item], _ split: Int) -> ([Item], [Item]) {
        let chosen = items.enumerated().filter { (split >> $0.offset) & 1 == 1 }.map(\.element)
        let others = items.enumerated().filter { (split >> $0.offset) & 1 == 0 }.map(\.element)
        return (chosen, others)
    }

    // MARK: The corner

    /// The nest in the corner of a strip, what shares the strip with it, and
    /// the rest of the wall.
    private struct Corner {
        let nest: CGRect
        let strip: CGRect
        let rest: CGRect
    }

    /// The two corners for a strip whose pictures take `share` of the time: a
    /// column with them over the nest, and a row with them beside it. The nest
    /// has the wall's own shape, as it grows to the whole wall: with side k its
    /// strip has k(1 - k) for them, of the 1 - k² all the pictures have, so
    /// k = share / (1 - share). Held between its least and its most along the
    /// strip, the strip's breadth follows, and the wall in it shows a little
    /// less.
    private static func corners(_ share: Double, _ size: CGSize) -> [Corner] {
        let along = min(nestMost, max(nestLeast, share / (1 - share)))
        let breadth = share / (1 - along + share * along)
        let column = size.width * breadth
        let row = size.height * breadth
        let nestHeight = size.height * along
        let nestWidth = size.width * along
        return [
            Corner(
                nest: CGRect(x: 0, y: size.height - nestHeight, width: column, height: nestHeight),
                strip: CGRect(x: 0, y: 0, width: column, height: size.height - nestHeight),
                rest: CGRect(x: column, y: 0, width: size.width - column, height: size.height)
            ),
            Corner(
                nest: CGRect(x: 0, y: size.height - row, width: nestWidth, height: row),
                strip: CGRect(x: nestWidth, y: size.height - row, width: size.width - nestWidth, height: row),
                rest: CGRect(x: 0, y: 0, width: size.width, height: size.height - row)
            ),
        ]
    }

    /// How much of the shorter wall its nest leaves out, 0 when it has the
    /// wall's shape.
    private static func cutOff(_ nest: CGRect, _ size: CGSize) -> Double {
        let shape = nest.width / size.width / (nest.height / size.height)
        return 1 - min(shape, 1 / shape)
    }

    /// Every split of the pictures into those in the nest's strip and the
    /// rest, in a column and in a row.
    private static func nested(_ items: [Item], _ size: CGSize) -> BingeWallLayout? {
        let total = sum(items)
        var best: (cost: Double, layout: BingeWallLayout)?
        for split in 1..<max(1, (1 << items.count) - 1) {
            let (inStrip, others) = parts(of: items, split)
            for corner in corners(sum(inStrip) / total, size) {
                let a = cut(inStrip, corner.strip)
                let b = cut(others, corner.rest)
                // A big nest takes from the pictures, a cut one beheads its own.
                let cost = max(a.worst, b.worst)
                    + cutOff(corner.nest, size) * 4
                    + (corner.nest.width / size.width) * (corner.nest.height / size.height) * 2
                if best.map({ cost < $0.cost }) ?? true {
                    best = (cost, BingeWallLayout(nest: corner.nest, tiles: a.tiles + b.tiles))
                }
            }
        }
        return best?.layout
    }
}
