@testable import Core
import Foundation
import Testing

/// The season line's touches over generated paths (owner, 12 Dec: scrolling
/// the series page marked episodes). Whatever path a finger takes: a drag
/// paints only when its first `lockDistance` points run within `steepest`
/// degrees of level on a page at rest, and once decided it never changes; a
/// tap marks only when no scroll took part in it.
struct SeasonLineGestureTests {
    @Test func onlyALevelStartOnAStillPagePaintsAndNothingTurnsAScrollIntoAPaint() {
        var random = SeededGenerator(seed: 0x5EA5_0112)
        for run in 0..<2000 {
            let moving = Int.random(in: 0..<4, using: &random) == 0
            let touch = SeasonLineGesture.ScrollTouch(beganOnMovingScroll: moving, scrolled: 0)
            var axis = SeasonLineGesture.Axis.undecided
            var x = 0.0, y = 0.0
            var decidedAt: (Double, Double)?
            // A fling, a diagonal, a slow scroll or a level drag: steps of
            // random length at an angle that may turn as the finger goes.
            var heading = Double.random(in: 0..<360, using: &random)
            for _ in 0..<40 {
                heading += Double.random(in: -25...25, using: &random)
                let step = Double.random(in: 0.5...12, using: &random)
                x += cos(heading * .pi / 180) * step
                y += sin(heading * .pi / 180) * step
                let before = axis
                axis = SeasonLineGesture.axis(axis, dx: x, dy: y, touch: touch)
                if before != .undecided {
                    #expect(axis == before, "run \(run): \(before) turned into \(axis)")
                } else if axis != .undecided {
                    decidedAt = (x, y)
                }
            }
            guard let (dx, dy) = decidedAt else {
                #expect(hypot(x, y) < SeasonLineGesture.lockDistance || axis != .undecided, "run \(run): never decided")
                continue
            }
            let degrees = atan2(abs(dy), abs(dx)) * 180 / .pi
            let shouldPaint = !moving && degrees <= SeasonLineGesture.steepest
            #expect((axis == .paint) == shouldPaint, "run \(run): \(axis) at \(Int(degrees))° moving \(moving)")
        }
    }

    /// Every angle from level to upright, both ways: 20° or less paints.
    @Test func theAngleDecides() {
        for tenths in 0...900 {
            let degrees = Double(tenths) / 10
            for sign in [-1.0, 1.0] {
                let dx = cos(degrees * .pi / 180) * 12 * sign
                let dy = sin(degrees * .pi / 180) * 12
                let axis = SeasonLineGesture.axis(.undecided, dx: dx, dy: dy, touch: nil)
                #expect(axis == (degrees <= SeasonLineGesture.steepest ? .paint : .scroll), "\(degrees)°")
            }
        }
        #expect(SeasonLineGesture.axis(.undecided, dx: 9, dy: 0, touch: nil) == .undecided)
    }

    /// A tap that stopped a fling, or under which the page moved, never
    /// marks; a tap on a page at rest (or with no touch) always does.
    @Test func aTapMarksOnlyWhenNoScrollTookPart() {
        var random = SeededGenerator(seed: 0x7A9_0112)
        for _ in 0..<1000 {
            let moving = Bool.random(using: &random)
            let scrolled = Double.random(in: 0...40, using: &random)
            let touch = SeasonLineGesture.ScrollTouch(beganOnMovingScroll: moving, scrolled: scrolled)
            let marks = SeasonLineGesture.tapMarks(touch)
            #expect(marks == (!moving && scrolled <= SeasonLineGesture.stillness), "moving \(moving) scrolled \(scrolled)")
        }
        #expect(SeasonLineGesture.tapMarks(nil))
    }
}
