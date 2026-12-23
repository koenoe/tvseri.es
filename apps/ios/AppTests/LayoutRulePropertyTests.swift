import Core
import CoreGraphics
import Foundation
import SwiftUI
import Testing
@testable import tvseries

/// The app's pure layout rules over generated inputs: windows of every
/// size, months across two centuries, pictures of every width.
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

    /// The Bear's logo ran to the edge of its picture on the closed Duo (23
    /// Dec): its box was 180 wide whatever the picture left it. At every
    /// width a New this week tile's words end its margin short of the edge,
    /// the logo has its full box where there's room, and closed the next tile
    /// peeks.
    @Test func aReleaseTilesWordsKeepTheirMargin() {
        for row in stride(from: CGFloat(288), through: 1300, by: 1) {
            for pose in [Pose.closed, .tall, .wide] {
                let layout = ReleaseTileLayout(row: row, pose: pose)
                let start = layout.inset + layout.poster.width + layout.gap
                #expect(start + layout.textWidth == layout.size.width - layout.inset, "\(row), \(pose)")
                #expect(layout.logoBox.width == min(pose == .closed ? 180 : 220, layout.textWidth), "\(row), \(pose): \(layout.logoBox.width)")
                #expect(layout.poster.height + layout.inset * 2 < layout.size.height)
                #expect(pose != .closed || layout.size.width <= row - 40, "\(row): nothing peeks")
            }
        }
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

    /// DESIGN.md's rule: `kitWide` is the web's ≥ 768 (the whole window
    /// at least 768 wide), whatever its height. Pinned for every window
    /// size. (Home's cards that switch at the web's lg, 1024, are a separate
    /// open question: QA 10 Dec.)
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
