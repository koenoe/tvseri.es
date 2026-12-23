import CoreGraphics
import Foundation
import Testing
@testable import Core

/// The overview's two lanes: the web's rule replayed from its cases
/// (`contract/rules/profile-lanes`), and what must hold for any heights.
struct ProfileLanesTests {
    private struct Rule: Decodable {
        struct Case: Decodable {
            struct Block: Decodable {
                let empty: Bool
                let height: Double
                let name: String
            }

            let blocks: [Block]
            let expected: [[String]]
        }

        let cases: [Case]
    }

    @Test(arguments: [("owner", ProfileLanes.Rule.owner), ("visitor", .visitor)])
    func everyBlockStandsWhereTheWebPutsIt(_ name: String, _ rule: ProfileLanes.Rule) throws {
        let cases = try JSONDecoder().decode(Rule.self, from: Contract.data("rules/profile-lanes/\(name).json")).cases
        #expect(cases.count >= 14)
        for c in cases {
            let lanes = ProfileLanes(c.blocks.map { .init(isEmpty: $0.empty, first: $0.height, second: $0.height) }, by: rule)
            let placed = [lanes.first, lanes.second].map { $0.map { c.blocks[$0].name } }
            #expect(placed == c.expected, "\(c.blocks.map(\.height))")
        }
    }

    /// Any mix of full and empty blocks, each taller in the narrower lane.
    private static func blocks(_ count: Int, _ random: inout SeededGenerator) -> [ProfileLanes.Block] {
        (0..<count).map { _ in
            let isEmpty = Bool.random(using: &random)
            let first = isEmpty ? 194 : CGFloat.random(in: 166...700, using: &random)
            return .init(isEmpty: isEmpty, first: first, second: first + (isEmpty ? 0 : CGFloat.random(in: 0...60, using: &random)))
        }
    }

    /// The hole is at most one empty block, unless the full ones alone can't
    /// be cut any better; and never bigger than the fixed three and three's.
    @Test func theHoleIsNoBiggerThanOneEmptyBlock() {
        var random = SeededGenerator(seed: 20_261_223)
        for _ in 0..<2000 {
            let blocks = Self.blocks(6, &random)
            let hole = ProfileLanes(blocks, by: .owner).hole(blocks)
            #expect(hole <= ProfileLanes.Rule.owner.busy.hole(blocks))
            let oneEmpty = 194 + ProfileLanes.gap
            let full = blocks.indices.filter { !blocks[$0].isEmpty }
            let empty = CGFloat(blocks.count - full.count) * oneEmpty
            // How far apart the full ones alone end, less all the empty ones under the shorter lane.
            let best = (0...full.count).map { cut in
                let left = full.prefix(cut).reduce(0) { $0 + blocks[$1].first + ProfileLanes.gap }
                let right = full.dropFirst(cut).reduce(0) { $0 + blocks[$1].second + ProfileLanes.gap }
                return max(0, abs(left - right) - empty)
            }.min() ?? 0
            #expect(hole <= max(oneEmpty, best), "\(blocks)")
        }
    }

    /// Every block once, the full ones as the page lists them, the empty
    /// ones under them.
    @Test func theFullBlocksKeepTheirOrder() {
        var random = SeededGenerator(seed: 1)
        for _ in 0..<2000 {
            let blocks = Self.blocks(6, &random)
            let lanes = ProfileLanes(blocks, by: .owner)
            let all = lanes.first + lanes.second
            #expect(all.sorted() == Array(0..<6))
            #expect(all.filter { !blocks[$0].isEmpty } == (0..<6).filter { !blocks[$0].isEmpty })
            for lane in [lanes.first, lanes.second] {
                let flags = lane.map { blocks[$0].isEmpty }
                #expect(flags == flags.filter { !$0 } + flags.filter { $0 }, "an empty block over a full one: \(lane)")
            }
        }
    }

    @Test func aVisitorsThreeStartWithTheFirstAndEndAsEvenAsTheyCan() {
        var random = SeededGenerator(seed: 2)
        for _ in 0..<2000 {
            let blocks = Self.blocks(3, &random)
            let lanes = ProfileLanes(blocks, by: .visitor)
            #expect(lanes.first.first == 0)
            #expect((lanes.first + lanes.second).sorted() == [0, 1, 2])
            #expect(lanes.first == lanes.first.sorted() && lanes.second == lanes.second.sorted())
            #expect(lanes.hole(blocks) <= ProfileLanes.Rule.visitor.busy.hole(blocks))
        }
    }
}
