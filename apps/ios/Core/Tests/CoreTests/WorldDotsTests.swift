import Core
import Foundation
import Testing

@Suite struct WorldDotsTests {
    @Test func gridHasExactDimensionsAndValidCountryLookup() {
        #expect(WorldDots.cols == 136)
        #expect(WorldDots.rows == 84)
        #expect(WorldDots.grid.unicodeScalars.count == 136 * 84)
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
