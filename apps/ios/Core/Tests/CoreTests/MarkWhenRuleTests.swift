import Core
import Foundation
import Testing

/// What a pick in the date panel saves, replayed from the cases the web's own
/// `toMarkWhen` wrote (`contract/rules/mark-when`).
struct MarkWhenRuleTests {
    private struct Case: Decodable {
        let day: Double?
        let expected: MarkWhen
        let now: Double
        let pick: String
        let zone: String
    }

    /// Yesterday was saved at 21:00, a time nobody watched at, where the site
    /// saves this time a day earlier (24 Dec).
    @Test func aPickSavesWhatTheWebsiteSaves() throws {
        for one in try Contract.cases("mark-when/toMarkWhen", as: Case.self) {
            let zone = try #require(TimeZone(identifier: one.zone))
            let calendar = WatchDateCalendar.mondayCalendar(timeZone: zone)
            let now = Self.date(one.now)
            let pick: DatePick
            switch one.pick {
            case "now": pick = .now
            case "yesterday": pick = .yesterday(now: now, calendar: calendar)
            case "weekend": pick = .lastWeekend(now: now, calendar: calendar)
            case "unknown": pick = .unknown
            case "day": pick = .day(Self.date(try #require(one.day)), now: now, calendar: calendar)
            // The app sends the offset of the moment it is asked.
            case "release": continue
            default:
                Issue.record("a pick the app doesn't know: \(one.pick)")
                continue
            }
            #expect(pick.when == one.expected, "\(one.pick) at \(one.now) in \(one.zone)")
        }
    }

    private static func date(_ ms: Double) -> Date { Date(timeIntervalSince1970: ms / 1000) }
}
