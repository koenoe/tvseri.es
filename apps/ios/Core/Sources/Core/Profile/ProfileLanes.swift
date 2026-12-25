import CoreGraphics

/// Where each block of a profile's overview stands, in one stack and in two
/// lanes side by side: what has something in it first, the empty ones under
/// it. The web's `lanePlacement.ts`, held to it by
/// `contract/rules/profile-lanes`. Blocks go by their place on the page.
public struct ProfileLanes: Equatable, Sendable {
    /// A block's height in each lane: the fold's panes aren't equally wide.
    public struct Block: Equatable, Sendable {
        public let isEmpty: Bool
        public let first: CGFloat
        public let second: CGFloat

        public init(isEmpty: Bool, first: CGFloat, second: CGFloat) {
            self.isEmpty = isEmpty
            // Whole points, so a rounding error never settles a tie.
            self.first = first.rounded()
            self.second = second.rounded()
        }
    }

    public enum Rule: Sendable {
        /// The full blocks keep their order, cut into two lanes; the empty
        /// ones go under them.
        case owner
        /// Three blocks: one has a lane to itself, the stack's first opens
        /// the first lane.
        case visitor

        /// The placeholder's lanes.
        public var busy: ProfileLanes {
            switch self {
            case .owner: ProfileLanes(first: [0, 1, 2], second: [3, 4, 5])
            case .visitor: ProfileLanes(first: [0], second: [1, 2])
            }
        }
    }

    /// Between two blocks of a lane.
    public static let gap: CGFloat = 20

    /// The blocks of each lane, top to bottom.
    public let first: [Int]
    public let second: [Int]

    /// The blocks in one stack: an empty one never stands above one with
    /// something in it.
    public static func stack(isEmpty: [Bool]) -> [Int] {
        let blocks = isEmpty.indices
        return blocks.filter { !isEmpty[$0] } + blocks.filter { isEmpty[$0] }
    }

    private init(first: [Int], second: [Int]) {
        self.first = first
        self.second = second
    }

    /// The lanes that end nearest each other; of equal ones, the first the
    /// web tries.
    public init(_ blocks: [Block], by rule: Rule) {
        let options = switch rule {
        case .owner: Self.owner(blocks)
        case .visitor: Self.visitor(blocks)
        }
        self = options.min { $0.hole(blocks) < $1.hole(blocks) } ?? rule.busy
    }

    /// How far apart the two lanes end.
    public func hole(_ blocks: [Block]) -> CGFloat {
        let left = first.reduce(0) { $0 + blocks[$1].first + Self.gap }
        let right = second.reduce(0) { $0 + blocks[$1].second + Self.gap }
        return abs(left - right)
    }

    private static func owner(_ blocks: [Block]) -> [ProfileLanes] {
        let empty = blocks.indices.filter { blocks[$0].isEmpty }
        let full = { (range: Range<Int>) in range.filter { !blocks[$0].isEmpty } }
        // From the last cut: of two equal answers, the first lane holds what
        // there is to see.
        return (0...blocks.count).reversed().flatMap { cut in
            (0...empty.count).map { under in
                ProfileLanes(first: full(0..<cut) + empty.prefix(under), second: full(cut..<blocks.count) + empty.dropFirst(under))
            }
        }
    }

    private static func visitor(_ blocks: [Block]) -> [ProfileLanes] {
        let stack = stack(isEmpty: blocks.map(\.isEmpty))
        return stack.map { alone in
            let paired = stack.filter { $0 != alone }
            return alone == stack.first
                ? ProfileLanes(first: [alone], second: paired)
                : ProfileLanes(first: paired, second: [alone])
        }
    }
}
