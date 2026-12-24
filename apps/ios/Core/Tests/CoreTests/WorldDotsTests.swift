import Core
import Foundation
import Testing

@Suite struct WorldDotsTests {
    private struct Map: Decodable {
        let codes: [String]
        let cols: Int
        let grid: [String]
        let height: Double
        let rows: Int
        let width: Double
    }

    @Test func theMapIsTheWebsites() throws {
        let web = try #require(try Contract.cases("world-dots/grid", as: Map.self).first)
        #expect(WorldDots.codes == web.codes)
        #expect(WorldDots.cols == web.cols)
        #expect(WorldDots.rows == web.rows)
        #expect(WorldDots.width == web.width)
        #expect(WorldDots.height == web.height)
        #expect(WorldDots.grid == web.grid.joined())
    }

    @Test func everyCountryIsLookedUp() {
        #expect(WorldDots.allDots.count > 1_500)

        let representedCodes = Set(WorldDots.allDots.compactMap(\.code))
        for expected in ["US", "GB", "NL", "DE", "JP", "AU"] {
            #expect(representedCodes.contains(expected), "Missing country code \(expected) in WorldDots")
        }
    }

    @Test func countryAlphaStaysWithinSpecBounds() {
        #expect(WorldDots.countryAlpha(count: 1, max: 1) == 1)
        #expect(WorldDots.countryAlpha(count: 1, max: 40) == 0.45)
        #expect(WorldDots.countryAlpha(count: 40, max: 40) == 1.0)
        for count in 1...50 {
            let alpha = WorldDots.countryAlpha(count: count, max: 50)
            #expect(alpha >= 0.45 && alpha <= 1.0)
        }
    }
}
