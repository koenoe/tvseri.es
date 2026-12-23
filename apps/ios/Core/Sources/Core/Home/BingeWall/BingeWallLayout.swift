import CoreGraphics
import Foundation

/// A wall of What to binge: a squarified treemap, each picture as big as the
/// time it takes, with the next shorter wall lying whole in the bottom left
/// corner of every wall but the first. The web's `layoutWall`, held to it by
/// `contract/rules/binge-wall/layout.json`: ties are settled by order (the
/// first split wins), so both draw the same rectangles.
public struct BingeWallLayout: Equatable, Sendable {
    public struct Tile: Equatable, Sendable {
        /// Which of the values it draws.
        public let index: Int
        public let frame: CGRect
    }

    /// Where the shorter wall lies; nil on the first.
    public let nest: CGRect?
    public let tiles: [Tile]

    /// The shorter wall's share of the wall it lies in.
    static let nestShare = 0.13
    /// A column narrower than this has no room for the shorter wall's name.
    private static let narrowColumn = 108.0

    /// `values` (minutes) as pictures in `size`; `nested`: with room for the
    /// shorter wall, which needs two pictures to lie between.
    public init(_ values: [Double], in size: CGSize, nested: Bool) {
        // Longest first; a tie keeps the values' own order.
        let items = values.enumerated()
            .map { Item(index: $0.offset, value: $0.element) }
            .sorted { ($1.value, $0.index) < ($0.value, $1.index) }
        if nested, let best = Self.bestSplit(items, size) {
            self = best
        } else {
            self.init(nest: nil, tiles: Self.squarify(items, CGRect(origin: .zero, size: size)))
        }
    }

    private init(nest: CGRect?, tiles: [Tile]) {
        self.nest = nest
        self.tiles = tiles
    }

    private struct Item {
        let index: Int
        let value: Double
    }

    private static func sum(_ items: some Sequence<Item>) -> Double {
        items.reduce(0) { $0 + $1.value }
    }

    /// The most stretched picture of a row along `side`, its long over its
    /// short edge.
    private static func worst(_ row: ArraySlice<Item>, along side: Double, areaPerMinute: Double) -> Double {
        let depth = sum(row) * areaPerMinute / side
        return row.map { item in
            let length = item.value * areaPerMinute / depth
            return max(length / depth, depth / length)
        }.max() ?? 0
    }

    /// `items` longest first, laid row by row along the box's shorter side.
    private static func squarify(_ items: [Item], _ box: CGRect) -> [Tile] {
        var tiles: [Tile] = []
        var rest = items[...]
        var box = box
        while !rest.isEmpty {
            let total = sum(rest)
            let side = min(box.width, box.height)
            let areaPerMinute = box.width * box.height / total

            var row = rest.prefix(1)
            while row.count < rest.count {
                let longer = rest.prefix(row.count + 1)
                if worst(longer, along: side, areaPerMinute: areaPerMinute) > worst(row, along: side, areaPerMinute: areaPerMinute) { break }
                row = longer
            }

            let inRow = sum(row)
            let isAcross = box.width < box.height
            let depth = inRow / total * (isAcross ? box.height : box.width)
            var along = 0.0
            for item in row {
                let length = item.value / inRow * side
                tiles.append(Tile(index: item.index, frame: isAcross
                    ? CGRect(x: box.minX + along, y: box.minY, width: length, height: depth)
                    : CGRect(x: box.minX, y: box.minY + along, width: depth, height: length)))
                along += length
            }
            rest = rest.dropFirst(row.count)
            box = isAcross
                ? CGRect(x: box.minX, y: box.minY + depth, width: box.width, height: box.height - depth)
                : CGRect(x: box.minX + depth, y: box.minY, width: box.width - depth, height: box.height)
        }
        return tiles
    }

    /// How far a split is from good: the nest's shape first (it grows to the
    /// whole wall, so it should have its shape), then the worst picture's.
    private static func cost(_ nest: CGRect, _ tiles: [Tile], _ size: CGSize) -> Double {
        let shape = abs(log(nest.width / nest.height / (size.width / size.height)))
        let worst = tiles.map { max($0.frame.width / $0.frame.height, $0.frame.height / $0.frame.width * 0.8) }.max() ?? 0
        return shape * 5 + worst * 0.35 + (nest.width < narrowColumn ? 9 : 0)
    }

    /// Every split of the pictures into those over the nested wall and those
    /// beside it, the cheapest kept: at most four pictures, so at most
    /// fourteen.
    private static func bestSplit(_ items: [Item], _ size: CGSize) -> BingeWallLayout? {
        let nestValue = sum(items) * nestShare / (1 - nestShare)
        let total = sum(items) + nestValue
        var best: (cost: Double, layout: BingeWallLayout)?
        for split in 1..<max(1, (1 << items.count) - 1) {
            // By the values' own order, not the sorted one, as the web counts.
            let over = items.filter { (split >> $0.index) & 1 == 1 }
            let beside = items.filter { (split >> $0.index) & 1 == 0 }
            let column = sum(over) + nestValue
            let columnWidth = size.width * column / total
            let nestHeight = size.height * nestValue / column
            let nest = CGRect(x: 0, y: size.height - nestHeight, width: columnWidth, height: nestHeight)
            let tiles = squarify(over, CGRect(x: 0, y: 0, width: columnWidth, height: size.height - nestHeight))
                + squarify(beside, CGRect(x: columnWidth, y: 0, width: size.width - columnWidth, height: size.height))
            let cost = cost(nest, tiles, size)
            if best.map({ cost < $0.cost }) ?? true {
                best = (cost, BingeWallLayout(nest: nest, tiles: tiles))
            }
        }
        return best?.layout
    }
}
