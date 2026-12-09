import Foundation
import Testing
@testable import Core

struct StatsTimelineMathTests {
    @Test func firstMondayUTCMatchesWebISOMondays() {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        formatter.timeZone = .gmt

        #expect(formatter.string(from: StatsTimelineMath.firstMondayUTC(year: 2025)) == "2024-12-30")
        #expect(formatter.string(from: StatsTimelineMath.firstMondayUTC(year: 2026)) == "2025-12-29")
        #expect(formatter.string(from: StatsTimelineMath.firstMondayUTC(year: 2021)) == "2021-01-04")
    }

    @Test func monthStartsAreMonotonicAndQuarterStartsAlign() {
        for year in [2021, 2025, 2026] {
            let ticks = StatsTimelineMath.monthStarts(year: year)
            #expect(ticks.count == 12)
            #expect(ticks[0].fraction >= 0 && ticks[0].fraction < 0.02)
            if year == 2021 {
                #expect(ticks[0].fraction == 0)
            } else {
                #expect(ticks[0].fraction > 0)
            }
            for idx in 1..<ticks.count {
                #expect(ticks[idx].fraction > ticks[idx - 1].fraction)
                #expect(ticks[idx].fraction < 1.0)
            }

            let starts = StatsTimelineMath.quarterStartsPx(year: year)
            #expect(starts.count == 4)
            #expect(starts[0] == 0)
            for idx in 1..<starts.count {
                #expect(starts[idx] > starts[idx - 1])
                #expect(starts[idx] < StatsTimelineMath.phoneTrackWidth)
            }
        }
    }

    @Test func openingAndActiveQuarterMatchScrollGeometry() {
        let starts = StatsTimelineMath.quarterStartsPx(year: 2026)
        let maxScroll = StatsTimelineMath.phoneTrackWidth - 336

        #expect(StatsTimelineMath.openingQuarter(year: 2026, isCurrentYear: false, currentWeekIndex: 48) == 0)
        #expect(StatsTimelineMath.openingQuarter(year: 2026, isCurrentYear: true, currentWeekIndex: 0) == 0)
        #expect(StatsTimelineMath.openingQuarter(year: 2026, isCurrentYear: true, currentWeekIndex: 15) == 1)
        #expect(StatsTimelineMath.openingQuarter(year: 2026, isCurrentYear: true, currentWeekIndex: 48) == 3)

        #expect(StatsTimelineMath.activeQuarter(scrollX: 0, startsPx: starts, maxScroll: maxScroll) == 0)
        #expect(StatsTimelineMath.activeQuarter(scrollX: starts[1], startsPx: starts, maxScroll: maxScroll) == 1)
        #expect(StatsTimelineMath.activeQuarter(scrollX: starts[2], startsPx: starts, maxScroll: maxScroll) == 2)
        #expect(StatsTimelineMath.activeQuarter(scrollX: maxScroll, startsPx: starts, maxScroll: maxScroll) == 3)
    }

    @Test func grabOffsetScrollMappingAndMonthLabelsMatchWeb() {
        #expect(StatsTimelineMath.grabOffset(pointerX: 120, windowLeft: 100, windowWidth: 80) == 20)
        #expect(StatsTimelineMath.grabOffset(pointerX: 40, windowLeft: 100, windowWidth: 80) == 40)
        #expect(StatsTimelineMath.grabOffset(pointerX: 240, windowLeft: 100, windowWidth: 80) == 40)

        let maxScroll: Double = 936
        #expect(StatsTimelineMath.scrollForWindow(left: -20, overviewWidth: 320, maxScroll: maxScroll) == 0)
        #expect(StatsTimelineMath.scrollForWindow(left: 500, overviewWidth: 320, maxScroll: maxScroll) == maxScroll)
        let mid = StatsTimelineMath.scrollForWindow(left: 80, overviewWidth: 320, maxScroll: maxScroll)
        #expect(abs(mid - StatsTimelineMath.phoneTrackWidth * 0.25) < 0.01)

        #expect(StatsTimelineMath.monthSpan(firstWeek: 8, lastWeek: 11, year: 2026) == "Feb – Mar")
        #expect(StatsTimelineMath.monthSpan(firstWeek: 10, lastWeek: 11, year: 2026) == "Mar")
        #expect(StatsTimelineMath.monthsInView(fromWeek: 0, toWeek: 13, year: 2026) == "January to March")
    }
}
