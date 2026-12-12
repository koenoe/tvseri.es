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

        #expect(StatsTimelineMath.monthsInView(fromWeek: 0, toWeek: 13, year: 2026) == "January to March")
    }

    /// The server ranks the rows (`rank`, 0 = most hours); the app shows
    /// the top of that rank, never ranking them itself: every row here has
    /// the same hours, so only the server's rank can pick the Q4 hits.
    @Test func visibleRowsShowsTheServersTopRanksInWatchedOrderOrByRank() throws {
        var jsonItems: [String] = []
        // 16 early Q1 shows with low hours (orderIndex 0..<16)
        for index in 0..<16 {
            jsonItems.append("""
            {
              "activeWeeks": [0, 1],
              "backdropColor": "",
              "episodeCount": 2,
              "firstWeek": 0,
              "lastWeek": 2,
              "months": "Jan",
              "orderIndex": \(index),
              "poster": "",
              "rank": \(4 + index),
              "runtimeText": "2h",
              "seriesId": \(100 + index),
              "slug": "q1-\(index)",
              "status": "finished",
              "title": "Q1 Show \(index)",
              "totalMinutes": 60
            }
            """)
        }
        // 4 late Q4 shows with high hours (orderIndex 16..<20)
        for offset in 0..<4 {
            let orderIndex = 16 + offset
            jsonItems.append("""
            {
              "activeWeeks": [40, 50],
              "backdropColor": "",
              "episodeCount": 20,
              "firstWeek": 40,
              "lastWeek": 51,
              "months": "Oct – Dec",
              "orderIndex": \(orderIndex),
              "poster": "",
              "rank": \(3 - offset),
              "runtimeText": "20h",
              "seriesId": \(200 + offset),
              "slug": "q4-\(offset)",
              "status": "still-watching",
              "title": "Q4 Hit \(offset)",
              "totalMinutes": 60
            }
            """)
        }

        let payload = "[\(jsonItems.joined(separator: ","))]"
        let rows = try JSONDecoder().decode([ProfileStats.ShowRow].self, from: Data(payload.utf8))

        let orderCap16 = StatsTimelineMath.visibleRows(from: rows, sortByHours: false, cap: 16)
        #expect(orderCap16.count == 16)
        // Includes ALL 4 Q4 hits spanning into week 50 despite late orderIndex, ordered by orderIndex.
        for offset in 0..<4 {
            #expect(orderCap16.contains { $0.seriesId == 200 + offset })
        }
        #expect(orderCap16.map(\.orderIndex) == orderCap16.map(\.orderIndex).sorted())
        #expect(orderCap16.contains { $0.lastWeek == 51 })

        let hoursCap16 = StatsTimelineMath.visibleRows(from: rows, sortByHours: true, cap: 16)
        #expect(hoursCap16.count == 16)
        #expect(hoursCap16.prefix(4).map(\.seriesId) == [203, 202, 201, 200])
    }
}
