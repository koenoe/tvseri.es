import CoreGraphics
import Foundation

/// How What to binge's walls lie over one another between two lengths: 0 is
/// the shortest wall, 1 the next. A shorter wall shrinks into the corner of
/// the longer one, which grows from there, so the way between them is one
/// scale, drawn as a picture would be under two fingers. Pure: the same
/// number always draws the same picture, so a drag, a pinch and the spring
/// that ends them share it.
public struct BingeWallZoom: Equatable, Sendable {
    public let size: CGSize
    public let layouts: [BingeWallLayout]
    /// Half the gap between two pictures: every tile stands this far in.
    public static let inset = 2.0
    /// A picture's corners, and the shorter wall's once it's in its corner.
    public static let corner = 10.0

    /// Each wall's size in the next longer one's corner: the first fills it.
    private let shares: [Double]
    /// Their logarithms, added up: the way between two walls.
    private let depths: [Double]

    public init(_ minutes: [[Double]], in size: CGSize) {
        self.size = size
        layouts = minutes.enumerated().map { BingeWallLayout($0.element, in: size, nested: $0.offset > 0) }
        shares = layouts.enumerated().map { index, layout in
            guard index > 0 else { return 1 }
            let nest = layout.nest ?? Self.cornerWithout(nest: size)
            return max(nest.width / size.width, nest.height / size.height)
        }
        var depths: [Double] = []
        for share in shares { depths.append((depths.last ?? 0) + log(share)) }
        self.depths = depths
    }

    /// The longest wall's place on the slider.
    public var last: Double { Double(max(0, layouts.count - 1)) }

    /// A wall of one picture has no corner to spare: the shorter one leaves
    /// towards the same place and fades.
    private static func cornerWithout(nest size: CGSize) -> CGRect {
        let share = BingeWallLayout.nestShare.squareRoot()
        return CGRect(x: 0, y: size.height * (1 - share), width: size.width * share, height: size.height * share)
    }

    // MARK: What's drawn

    /// A rounded frame in a wall's own points.
    public struct Cut: Equatable, Sendable {
        public var rect: CGRect
        public var corner = 0.0
    }

    public struct Layer: Equatable, Sendable {
        /// From the wall's bottom left corner.
        public var scale = 1.0
        public var opacity = 0.0
        /// What shows of it, in its own points.
        public var cut: Cut
        /// The cut of the wall it lies in, for one two walls down: drawn too
        /// small for a corner of its own, it would show outside that one's.
        public var within: Cut?
        /// Its pictures' words: only near its own length.
        public var words = 0.0
        /// The name over the shorter wall in its corner.
        public var name = 0.0
    }

    public func layer(_ index: Int, at zoom: Double) -> Layer {
        let place = min(max(zoom, 0), last)
        let scale = exp(depth(place) - (zoom - place) * Self.give - depths[index])
        let wall = Double(index)
        var layer = Layer(scale: scale, cut: Cut(rect: CGRect(origin: .zero, size: size)))
        // A longer wall waits under the one that covers it; one far shorter
        // than the wall on show is too small to see.
        guard wall < place + 1, scale > 0.04 else { return layer }
        layer.opacity = 1
        let past = place - wall
        layer.words = past > 0 ? max(0, 1 - past * 3) : max(0, 1 + past * 1.6)
        layer.name = max(0, 1 - abs(past) * 3)
        if past > 0, index + 1 < layouts.count {
            let way = min(1, past)
            let next = layouts[index + 1].nest
            let nest = next ?? Self.cornerWithout(nest: size)
            let share = shares[index + 1]
            let width = size.width * (1 - (1 - nest.width / (size.width * share)) * way)
            let height = size.height * (1 - (1 - nest.height / (size.height * share)) * way)
            let margin = Self.inset / scale * way
            layer.cut.rect = CGRect(x: margin, y: size.height - height + margin, width: width - 2 * margin, height: height - 2 * margin)
            layer.cut.corner = Self.corner / scale * way
            if next == nil { layer.opacity = 1 - way }
        }
        if past > 1 {
            let holder = self.layer(Int(place.rounded(.up)) - 1, at: zoom)
            let ratio = holder.scale / scale
            let rect = holder.cut.rect
            layer.within = Cut(
                rect: CGRect(x: rect.minX * ratio, y: size.height - (size.height - rect.minY) * ratio, width: rect.width * ratio, height: rect.height * ratio),
                corner: holder.cut.corner * ratio
            )
        }
        return layer
    }

    private func depth(_ place: Double) -> Double {
        guard depths.count > 1 else { return 0 }
        let from = min(Int(place), depths.count - 2)
        return depths[from] + (depths[from + 1] - depths[from]) * (place - Double(from))
    }

    /// A tile's frame, its gap to the next left out.
    public func frame(_ tile: BingeWallLayout.Tile) -> CGRect {
        tile.frame.insetBy(dx: Self.inset, dy: Self.inset)
    }

    /// The shorter wall's place in `index`'s corner, its gap left out.
    public func nest(_ index: Int) -> CGRect? {
        layouts[index].nest?.insetBy(dx: Self.inset, dy: Self.inset)
    }

    // MARK: The finger

    /// How far the walls give past the last length.
    private static let most = 0.12
    /// How much of that way is scale.
    private static let give = 0.6

    /// Past an end the wall gives less the further it's pulled.
    public static func held(_ zoom: Double, last: Double) -> Double {
        let place = min(max(zoom, 0), last)
        let over = zoom - place
        let given = most * (1 - 1 / (abs(over) * 2.5 + 1))
        return place + (over < 0 ? -given : given)
    }

    /// Where two fingers `magnification` apart hold the walls: a picture
    /// stays as big as they spread it.
    public func pinched(from start: Double, by magnification: Double) -> Double {
        guard depths.count > 1, magnification > 0 else { return start }
        let place = min(max(start, 0), last)
        let wanted = depth(place) + log(magnification)
        // The depths fall with every longer wall.
        let from = depths.indices.dropLast().last { depths[$0] >= wanted } ?? 0
        return Double(from) + (wanted - depths[from]) / (depths[from + 1] - depths[from])
    }

    /// The wall it comes to rest on, let go at `speed` (walls a second): a
    /// flick goes one further than the finger did.
    public static func landing(from zoom: Double, speed: Double, last: Double) -> Int {
        let thrown = min(max(speed * 0.18, -0.45), 0.45)
        return Int(min(max((zoom + thrown).rounded(), 0), last))
    }
}
