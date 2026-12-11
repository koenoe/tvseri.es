import CoreGraphics
import Testing
@testable import tvseries

/// Every map pin keeps a 44 pt target (ACTION-AUDIT HO15): a touch picks
/// the pin nearest it within 22 pt, so two pins 10 pt apart each still win
/// their own side instead of shrinking to 24 pt targets.
@MainActor
struct MapPinsHitTests {
    private let pins: [(index: Int, point: CGPoint)] = [
        (0, CGPoint(x: 100, y: 100)),
        (1, CGPoint(x: 110, y: 100)),
        (2, CGPoint(x: 300, y: 200)),
    ]

    @Test func aTouchPicksTheNearestPin() {
        #expect(MapPins.nearest(to: CGPoint(x: 98, y: 101), in: pins) == 0)
        #expect(MapPins.nearest(to: CGPoint(x: 112, y: 99), in: pins) == 1)
        #expect(MapPins.nearest(to: CGPoint(x: 300, y: 221), in: pins) == 2)
    }

    @Test func aTouchFartherThanHalfATargetPicksNothing() {
        #expect(MapPins.nearest(to: CGPoint(x: 300, y: 223), in: pins) == nil)
        #expect(MapPins.nearest(to: CGPoint(x: 200, y: 150), in: pins) == nil)
    }
}
