import Foundation
import Observation
import Testing
@testable import Core

/// The phone Gantt's scroll (`StatsGanttScroll`): the offset moves every
/// frame, while what the section draws from it (`window`) changes only when a
/// week edge or an end crosses the viewport (perf audit 9 Dec, item 12).
@MainActor
struct StatsGanttScrollTests {
    private static let viewport = 336.0
    private static let maxScroll = StatsTimelineMath.phoneTrackWidth - viewport

    @Test func aSweepAcrossTheTrackChangesTheWindowAtWeekEdgesOnly() {
        let scroll = StatsGanttScroll()
        scroll.move(to: 0, viewportWidth: Self.viewport, maxScroll: Self.maxScroll)
        let changes = Counter()
        observeWindow(scroll, changes)

        var frames = 0
        var x = 0.0
        while x <= Self.maxScroll {
            scroll.move(to: x, viewportWidth: Self.viewport, maxScroll: Self.maxScroll)
            frames += 1
            x += 0.5
        }

        // Each week edge crosses each side of the viewport once, and each
        // end's fade turns once.
        #expect(frames > 1800)
        #expect(changes.value <= 2 * StatsTimelineMath.weeksCount + 2, "\(changes.value) window writes for \(frames) frames")
        #expect(changes.value > 0)
    }

    @Test func aMoveWithinAWeekLeavesTheWindowAlone() {
        let scroll = StatsGanttScroll()
        scroll.move(to: 100, viewportWidth: Self.viewport, maxScroll: Self.maxScroll)
        let changes = Counter()
        observeWindow(scroll, changes)

        // 100 + 336 = 436: weeks 4 (96–120) to 18 (432–456) stay in view.
        for x in stride(from: 100.0, through: 119.5, by: 0.5) {
            scroll.move(to: x, viewportWidth: Self.viewport, maxScroll: Self.maxScroll)
        }

        #expect(changes.value == 0)
        #expect(scroll.x == 119.5)
    }

    @Test func theWindowMatchesTheOffsetItCameFrom() {
        let weekPx = StatsTimelineMath.phoneWeekWidth
        for x in stride(from: 0.0, through: Self.maxScroll, by: 3.7) {
            let window = StatsTimelineMath.PhoneWindow(offsetX: x, viewportWidth: Self.viewport, maxScroll: Self.maxScroll)
            let fromWeek = x / weekPx
            let toWeek = (x + Self.viewport) / weekPx
            for week in 0...StatsTimelineMath.weeksCount {
                // What the pinned overlay asked of the raw offset per row.
                #expect(window.hasPassed(week: week) == (fromWeek >= Double(week)))
                #expect(window.isBefore(week: week) == (toWeek <= Double(week)))
            }
            #expect(window.fadesLeading == (x > 1))
            #expect(window.fadesTrailing == (x < Self.maxScroll - 1))
            #expect(
                StatsTimelineMath.monthsInView(window, year: 2026)
                    == StatsTimelineMath.monthsInView(fromWeek: fromWeek, toWeek: toWeek, year: 2026)
            )
        }
    }

    /// Counts every write to `window`, re-arming after each one.
    private func observeWindow(_ scroll: StatsGanttScroll, _ counter: Counter) {
        withObservationTracking {
            _ = scroll.window
        } onChange: {
            // Writes come from the main actor, so the change is told there.
            MainActor.assumeIsolated {
                counter.value += 1
                observeWindow(scroll, counter)
            }
        }
    }
}

@MainActor
private final class Counter {
    var value = 0
}
