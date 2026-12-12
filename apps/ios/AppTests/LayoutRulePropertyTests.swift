import Core
import CoreGraphics
import Foundation
import SwiftUI
import Testing
@testable import tvseries

/// The app's pure layout rules over generated inputs: windows of every
/// size, months across two centuries, crowded maps.
@MainActor
struct LayoutRulePropertyTests {
    /// 58bc16e19: the closed display on its side (678 × 466) got a portrait
    /// layout whose art outran the screen. DESIGN.md: a window 768 pt or
    /// wider, or wider than it is tall, is wide; 560 or wider is tall; else
    /// closed. Pose only grows as the window widens at a fixed height.
    @Test func aWindowsPoseFollowsItsShapeAtEverySize() {
        var random = SeededGenerator(seed: 0x58BC_16E1)
        for _ in 0..<2000 {
            let size = CGSize(width: CGFloat.random(in: 200...1500, using: &random).rounded(), height: CGFloat.random(in: 200...1500, using: &random).rounded())
            let pose = Pose(size)
            let expected: Pose = size.width >= 768 || size.width > size.height ? .wide : (size.width >= 560 ? .tall : .closed)
            #expect(pose == expected, "\(size): \(pose)")
            let rank: (Pose) -> Int = { switch $0 { case .closed: 0; case .tall: 1; case .wide: 2 } }
            let wider = Pose(CGSize(width: size.width + 40, height: size.height))
            #expect(rank(wider) >= rank(pose), "\(size): widening went from \(pose) to \(wider)")
        }
        // The Duo's own windows, and the closed display on its side.
        #expect(Pose(SnapshotWindow.closed.size) == .closed)
        #expect(Pose(SnapshotWindow.tall.size) == .tall)
        #expect(Pose(SnapshotWindow.wide.size) == .wide)
        #expect(Pose(CGSize(width: 678, height: 466)) == .wide)
    }

    /// c4264f34a: the calendar's legend moved between months, as a month
    /// drew five or six weeks. Every month from 1990 to 2060 is six Monday
    /// weeks of consecutive days, its own days each once and in order, the
    /// 1st in the first week.
    @Test func everyMonthIsSixMondayWeeksOfItsDaysInOrder() throws {
        let calendar = WatchDateCalendar.mondayCalendar()
        let parse = DateFormatter()
        parse.calendar = calendar
        parse.timeZone = calendar.timeZone
        parse.locale = Locale(identifier: "en_US_POSIX")
        parse.dateFormat = "yyyy-MM-dd"
        for year in 1990...2060 {
            for month in 1...12 {
                let key = String(format: "%04d-%02d", year, month)
                let cells = ProfileCalendarMonthCard.monthCells(monthKey: key)
                #expect(cells.count == 42, "\(key): \(cells.count) cells")
                let first = try #require(cells.first.flatMap { parse.date(from: $0.iso) }, "\(key): no first day")
                #expect(calendar.component(.weekday, from: first) == 2, "\(key): the grid starts on \(cells[0].iso), not a Monday")
                let dates = cells.compactMap { parse.date(from: $0.iso) }
                #expect(dates.count == 42, "\(key): an unreadable day")
                for (a, b) in zip(dates, dates.dropFirst()) where calendar.dateComponents([.day], from: a, to: b).day != 1 {
                    Issue.record("\(key): \(parse.string(from: a)) then \(parse.string(from: b))")
                }
                let own = cells.filter(\.inMonth).map(\.dayNumber)
                let length = try #require(calendar.range(of: .day, in: .month, for: first.addingTimeInterval(14 * 86_400))?.count)
                #expect(own == Array(1...length), "\(key): its days are \(own)")
                #expect(cells.prefix(7).contains { $0.inMonth && $0.dayNumber == 1 }, "\(key): the 1st isn't in the first week")
            }
        }
    }

    /// 4434fc45d: crowded map pins shrank to 24 pt targets. Over generated
    /// crowds and touches: a touch picks a pin within 22 pt (half a 44 pt
    /// target) and no pin nearer than it; it picks nothing only when every
    /// pin is farther than that; a touch on any pin picks a pin on that spot.
    @Test func aTouchPicksTheNearestPinWithinHalfATarget() {
        var random = SeededGenerator(seed: 0x4434_FC45)
        let distance: (CGPoint, CGPoint) -> CGFloat = { hypot($0.x - $1.x, $0.y - $1.y) }
        for run in 0..<500 {
            let spread = random.pick([CGFloat(30), 120, 400])
            let pins = (0..<Int.random(in: 1...12, using: &random)).map { index in
                (index: index, point: CGPoint(x: CGFloat.random(in: 0...spread, using: &random), y: CGFloat.random(in: 0...spread, using: &random)))
            }
            for _ in 0..<20 {
                let touch = CGPoint(x: CGFloat.random(in: -30...(spread + 30), using: &random), y: CGFloat.random(in: -30...(spread + 30), using: &random))
                let nearest = pins.map { distance($0.point, touch) }.min() ?? .infinity
                if let picked = MapPins.nearest(to: touch, in: pins) {
                    let pin = pins[picked]
                    #expect(distance(pin.point, touch) <= 22, "run \(run): picked a pin \(distance(pin.point, touch)) away")
                    #expect(abs(distance(pin.point, touch) - nearest) < 0.001, "run \(run): picked \(distance(pin.point, touch)) away, one is \(nearest)")
                } else {
                    #expect(nearest > 22, "run \(run): nothing picked with a pin \(nearest) away")
                }
            }
            for pin in pins {
                let picked = MapPins.nearest(to: pin.point, in: pins)
                #expect(picked.map { distance(pins[$0].point, pin.point) } == 0, "run \(run): a touch on pin \(pin.index) picked \(String(describing: picked))")
            }
        }
    }

    /// The Profile sections' rows took the Duo's vertical bar as a literal
    /// 66 where the bar is at the side. They now read the window's width
    /// inside its side safe areas: in every Duo pose, with the bar's
    /// system inset (66 trailing closed and open wide, none held tall),
    /// that is the width the literal gave, so the Duo draws the same.
    @Test func theWindowsSafeWidthIsTheOldBarRuleOnTheDuo() {
        for (size, trailing) in [(CGSize(width: 466, height: 678), CGFloat(66)), (CGSize(width: 951, height: 669), 66), (CGSize(width: 669, height: 951), 0)] {
            let inner = CGSize(width: size.width - trailing, height: size.height)
            let layout = WindowLayout(size: inner, insets: EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: trailing), foldBand: nil)
            let legacy = layout.size.width - (layout.pose.tabBarAtFoot(windowSafeTop: 0) ? 0 : 66)
            #expect(layout.safeWidth == legacy, "\(size): \(layout.safeWidth), the literal gave \(legacy)")
        }
    }

    /// QA 10 Dec asked whether Home's cards open wide should take the web's
    /// widest layouts. DESIGN.md's rule: open wide is the web's desktop
    /// (`kitWide`, the whole window at least 768), closed and held tall its
    /// phone. Pinned for every window size.
    @Test func openWideIsTheWebsDesktopAndNothingElseIs() {
        var random = SeededGenerator(seed: 0x0D35_C70B)
        for _ in 0..<1000 {
            let size = CGSize(width: CGFloat.random(in: 300...1400, using: &random), height: CGFloat.random(in: 300...1400, using: &random))
            let layout = WindowLayout(size: size, insets: EdgeInsets(), foldBand: nil)
            #expect(layout.wide == (size.width >= 768), "\(size): wide \(layout.wide)")
        }
        #expect(WindowLayout(size: CGSize(width: 885, height: 669), insets: EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 66), foldBand: nil).wide)
    }
}
