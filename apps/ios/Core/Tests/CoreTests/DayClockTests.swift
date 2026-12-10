@testable import Core
import Foundation
import Testing

/// Wall countdowns, premiere stubs and Home's premieres follow the UTC day
/// while the app stays open (the web's `dayClock.ts`: checked each minute),
/// and a premiere that has aired never reads "Tonight" (`premiereDays.ts`:
/// none with `daysAway < 0`).
@MainActor
struct DayClockTests {
    private func at(_ iso: String) -> Date {
        try! Date(iso, strategy: .iso8601)
    }

    @Test func aTickInTheSameUTCDayChangesNothing() {
        let clock = DayClock(now: at("2026-12-10T08:00:00Z"))
        let before = clock.now
        clock.tick(at("2026-12-10T23:59:00Z"))
        #expect(clock.now == before)
    }

    @Test func aTickPastUTCMidnightMovesTheDay() {
        let clock = DayClock(now: at("2026-12-10T23:59:00Z"))
        clock.tick(at("2026-12-11T00:01:00Z"))
        #expect(clock.now == at("2026-12-11T00:01:00Z"))
    }

    @Test func homeOnADayDropsPremieresThatAired() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let day = home.onDay(at("2026-11-21T12:00:00Z"))
        let premieres = try #require(day.sections.first { $0.kind == .premieres })
        #expect(premieres.items.map(\.airDate) == ["2026-11-21", "2026-12-02", "2026-12-15"])
    }

    @Test func homeOnADayDropsACountdownThatAired() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/feature-countdown.json"))
        let before = home.onDay(at("2026-12-02T20:00:00Z"))
        let after = home.onDay(at("2026-12-03T00:00:01Z"))
        let countdown: (Home) -> Home.Feature.Countdown? = { home in
            home.sections.first { $0.kind == .feature }?.feature?.countdown
        }
        #expect(countdown(before)?.items.count == 1)
        #expect(countdown(after)?.items.isEmpty == true)
        #expect(countdown(after)?.links?.isEmpty == true)
    }
}
