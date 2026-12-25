import Core
import Foundation
import Testing

/// The web's relative-date words, replayed from the cases its own functions
/// wrote (`contract/rules/relative-date`), so "yesterday" and "in 3 days"
/// read the same in the app as on the site, whatever this Mac's region.
struct RelativeDateTests {
    private struct WhenCase: Decodable {
        let at: Double
        let capital: Bool
        let expected: String
        let now: Double
    }

    private struct MonthDayCase: Decodable {
        let at: Double
        let expected: String
    }

    /// `syncedWhen` and `syncedNight`
    private struct SyncedCase: Decodable {
        let at: Double
        let expected: String
        let now: Double
    }

    private struct LastWatchedCase: Decodable {
        let at: Double?
        let code: String?
        let now: Double
        let pill: String?
        let row: String?
        let service: String?
    }

    private struct MomentCase: Decodable {
        let at: Double
        let expected: String
        let now: Double
        let style: Moment.Style
        let zone: String
    }

    private struct OnDayCase: Decodable {
        let at: Double
        let expected: String
        let now: Double
        let zone: String
    }

    private struct CountdownCase: Decodable {
        let airDate: String
        let expected: String
        let now: Double
    }

    private struct CountdownOfCase: Decodable {
        struct Expected: Decodable {
            let count: Int
            let unit: String
        }

        let daysToGo: Int
        let expected: Expected
    }

    private struct PremiereCase: Decodable {
        let daysToGo: Int
        let expected: String
    }

    private struct MemberSinceCase: Decodable {
        let createdAt: String
        let expected: String?
        let now: Double
    }

    private func date(_ ms: Double) -> Date {
        Date(timeIntervalSince1970: ms / 1000)
    }

    @Test func formatWhenMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/formatWhen", as: WhenCase.self) {
            #expect(RelativeDate.when(date(c.at), now: date(c.now), capital: c.capital) == c.expected, "at \(c.at), now \(c.now)")
        }
    }

    /// The Snooze key named the device's day, the toast the server's, a day
    /// apart for an evening west of London (24 Dec).
    @Test func monthDayMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/formatMonthDay", as: MonthDayCase.self) {
            #expect(RelativeDate.monthDay(date(c.at)) == c.expected, "at \(c.at)")
        }
    }

    @Test func syncedWhenMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/syncedWhen", as: SyncedCase.self) {
            #expect(RelativeDate.syncedWhen(date(c.at), now: date(c.now)) == c.expected, "at \(c.at), now \(c.now)")
        }
    }

    @Test func syncedNightMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/syncedNight", as: SyncedCase.self) {
            #expect(RelativeDate.syncedNight(date(c.at), now: date(c.now)) == c.expected, "at \(c.at), now \(c.now)")
        }
    }

    @Test func aContinueCardsLastWatchedLinesMatchTheWeb() throws {
        var item = try #require(HomeMe.placeholderFull.continueWatching?.items.first)
        for c in try Contract.cases("relative-date/lastWatched", as: LastWatchedCase.self) {
            item.lastWatchedAt = c.at
            item.lastWatchedCode = c.code
            item.lastWatchedService = c.service
            #expect(item.lastWatchedLine(now: date(c.now)) == c.pill)
            #expect(item.recentSyncLine(now: date(c.now)) == c.row)
        }
    }

    @Test func formatMomentMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/formatMoment", as: MomentCase.self) {
            let zone = try #require(TimeZone(identifier: c.zone))
            #expect(RelativeDate.moment(date(c.at), now: date(c.now), style: c.style, timeZone: zone) == c.expected, "\(c.style) at \(c.at), now \(c.now), \(c.zone)")
        }
    }

    @Test func onDayMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/onDay", as: OnDayCase.self) {
            let zone = try #require(TimeZone(identifier: c.zone))
            #expect(RelativeDate.moment(date(c.at), now: date(c.now), style: .onDay, timeZone: zone) == c.expected, "at \(c.at), now \(c.now), \(c.zone)")
        }
    }

    @Test func formatCountdownMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/formatCountdown", as: CountdownCase.self) {
            #expect(RelativeDate.countdown(airDate: c.airDate, now: date(c.now)) == c.expected, "\(c.airDate), now \(c.now)")
        }
    }

    @Test func countdownOfMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/countdownOf", as: CountdownOfCase.self) {
            let countdown = RelativeDate.countdownOf(daysToGo: c.daysToGo)
            #expect(countdown.count == c.expected.count && countdown.unit.rawValue == c.expected.unit, "\(c.daysToGo) days")
        }
    }

    @Test func premiereLineMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/premiereLine", as: PremiereCase.self) {
            #expect(RelativeDate.premiereLine(daysToGo: c.daysToGo) == c.expected)
        }
    }

    /// 5af126815: the app said "Joined …" where the web says "Since …".
    @Test func memberSinceMatchesTheWeb() throws {
        for c in try Contract.cases("relative-date/memberSince", as: MemberSinceCase.self) {
            #expect(RelativeDate.memberSince(from: c.createdAt, now: date(c.now)) == c.expected, "\(c.createdAt) at \(c.now)")
        }
    }

    /// One English form whatever the phone's region.
    @Test func aDaysHeadingAndACountAreTheWebsEnglish() {
        #expect(RelativeDate.longDay("2026-12-24") == "Thursday, December 24")
        #expect(RelativeDate.longDay("soon") == "soon")
        #expect(9151.grouped == "9,151")
        #expect(1_234_567.grouped == "1,234,567")
        let now = Date(timeIntervalSince1970: 1_798_000_000)
        #expect(WatchDateCalendar.formatAirWeekdayDate("2026-11-13", now: now) == "Fri Nov 13")
        #expect(WatchDateCalendar.formatAirWeekdayDate("2025-11-14", now: now) == "Fri Nov 14, 2025")
    }
}
