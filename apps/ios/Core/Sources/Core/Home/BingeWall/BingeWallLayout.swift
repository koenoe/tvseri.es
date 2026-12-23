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
    /// A nest narrower than this has no room for the shorter wall's name.
    private static let narrowColumn = 108.0
    /// Width over height of the poster and the backdrop: past them a picture
    /// runs short or is cropped.
    private static let poster = 2.0 / 3
    private static let backdrop = 16.0 / 9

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

    /// How far a split is from good: the nest's shape (it grows to the whole
    /// wall, but a little off doesn't show), and the picture the furthest from
    /// its art's.
    private static func cost(_ nest: CGRect, _ tiles: [Tile], _ size: CGSize) -> Double {
        let nestShape = log(nest.width / nest.height / (size.width / size.height))
        let worst = tiles.map { tile in
            let shape = tile.frame.width / tile.frame.height
            return max(shape / backdrop, poster / shape)
        }.max() ?? 0
        return nestShape * nestShape * 4 + worst * 1.8 + (nest.width < narrowColumn ? 9 : 0)
    }

    /// The nested wall in the corner, with room over it and room beside it.
    private struct Corner {
        let nest: CGRect
        let over: CGRect
        let beside: CGRect

        /// One column holds the nest and what is over it; the rest stands beside.
        init(column: Double, in size: CGSize) {
            let width = size.width * column
            let height = size.height * nestShare / column
            let y = size.height - height
            nest = CGRect(x: 0, y: y, width: width, height: height)
            over = CGRect(x: 0, y: 0, width: width, height: y)
            beside = CGRect(x: width, y: 0, width: size.width - width, height: size.height)
        }

        /// One row holds the nest and what is beside it; the rest lies over both.
        init(row: Double, in size: CGSize) {
            let height = size.height * row
            let width = size.width * nestShare / row
            let y = size.height - height
            nest = CGRect(x: 0, y: y, width: width, height: height)
            over = CGRect(x: 0, y: 0, width: size.width, height: y)
            beside = CGRect(x: width, y: y, width: size.width - width, height: height)
        }
    }

    /// Every split of the pictures into those over the nested wall and those
    /// beside it, in a column and in a row, the cheapest kept: at most four
    /// pictures, so at most twenty-eight. On a phone a column as narrow as the
    /// nest leaves only slivers over it, and a row doesn't.
    private static func bestSplit(_ items: [Item], _ size: CGSize) -> BingeWallLayout? {
        let total = sum(items) / (1 - nestShare)
        var best: (cost: Double, layout: BingeWallLayout)?
        for split in 1..<max(1, (1 << items.count) - 1) {
            // By the values' own order, not the sorted one, as the web counts.
            let over = items.filter { (split >> $0.index) & 1 == 1 }
            let beside = items.filter { (split >> $0.index) & 1 == 0 }
            let corners = [
                Corner(column: sum(over) / total + nestShare, in: size),
                Corner(row: sum(beside) / total + nestShare, in: size)
            ]
            for corner in corners {
                let tiles = squarify(over, corner.over) + squarify(beside, corner.beside)
                let cost = cost(corner.nest, tiles, size)
                if best.map({ cost < $0.cost }) ?? true {
                    best = (cost, BingeWallLayout(nest: corner.nest, tiles: tiles))
                }
            }
        }
        return best?.layout
    }
}
