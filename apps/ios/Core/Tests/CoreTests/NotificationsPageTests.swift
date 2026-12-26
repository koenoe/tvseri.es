@testable import Core
import Foundation
import Testing

/// Settings' Notifications (`contract/app/notifications`) as the page reads it.
struct NotificationsPageTests {
    private static let friday = Date(timeIntervalSince1970: 1_794_571_200) // Nov 13, 2026, 12:00 UTC

    @Test func aRowSaysWhatItsNextMessageIsAbout() throws {
        let page = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json")

        #expect(page.rows.map(\.id) == [.syncs, .seasons, .episodes, .finished, .followers])
        #expect(page.rows.map { $0.line(now: Self.friday, timeZone: .gmt) } == [
            "All 3 are running", "All of Tulsa King on November 27", "The Pitt today", "Severance, one\u{A0}to\u{A0}go", "@juno on Monday",
        ])
    }

    @Test func aRowDrawsWhatItsNextMessageIsAbout() throws {
        let art = "https://image.tmdb.org/t/p/"
        let pictures = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json").rows.map(\.picture)

        #expect(pictures == [
            .services([
                .init(image: art + "w154/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", name: "Netflix"),
                .init(image: art + "w154/pvske1MyAoymrs5bguRfVqYiM9a.jpg", name: "Prime Video"),
            ], .running),
            .season(image: art + "w300_and_h450_bestv2/st_p_tulsa_king.jpg", ahead: true),
            .episode(image: art + "w454_and_h254_bestv2/st_s_pitt_s02e08.jpg", code: "S02E08"),
            .finished(
                next: .init(done: 9, image: art + "w300_and_h450_bestv2/st_p_severance.jpg", total: 10),
                behind: [
                    .init(image: art + "w300_and_h450_bestv2/st_p_chernobyl.jpg", seen: true),
                    .init(image: art + "w300_and_h450_bestv2/st_p_dark.jpg", seen: true),
                ]
            ),
            .member(username: "juno", level: .super),
        ])
    }

    @Test func aRowWithNothingAheadStillHasAPicture() throws {
        let page = try Fixture.decode(NotificationsPage.self, "app/notifications/nothing-ahead.json")

        #expect(page.rows.allSatisfy { $0.picture != nil && $0.countdown(now: Self.friday) == nil })
        #expect(page.rows.last?.picture == .member(username: nil, level: nil))
    }

    /// The ticket's count and the line beside it are about one day, whatever
    /// the hour and the zone.
    @Test(arguments: ["Pacific/Auckland", "Europe/London", "America/Los_Angeles"])
    func theTicketCountsTheDaysTheLineNames(_ zone: String) throws {
        let timeZone = try #require(TimeZone(identifier: zone))
        let row = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json").rows[1]
        let evening = try #require(row.lineAt?.date)

        for hours in -72..<(24 * 14) {
            let now = evening.addingTimeInterval(Double(-hours) * 3600)
            let days = RelativeDate.daysTo(evening, now: now, timeZone: timeZone)
            let words = row.line(now: now, timeZone: timeZone)
            #expect(row.countdown(now: now, timeZone: timeZone) == (days < 0 ? nil : RelativeDate.countdownOf(daysToGo: days)))
            #expect(words.hasSuffix("today") == (days == 0), "\(words), \(days) days")
            #expect(words.hasSuffix("tomorrow") == (days == 1), "\(words), \(days) days")
        }
    }

    @Test func aKindOfALaterServerIsLeftOut() throws {
        let page = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json") { object in
            var rows = object["rows"] as? [[String: Any]] ?? []
            rows[1]["id"] = "birthdays"
            object["rows"] = rows
        }

        #expect(page.rows.map(\.id) == [.syncs, .episodes, .finished, .followers])
    }

    @Test func aPictureOfALaterServerLeavesItsRow() throws {
        let page = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json") { object in
            var rows = object["rows"] as? [[String: Any]] ?? []
            rows[0]["picture"] = ["type": "confetti"]
            object["rows"] = rows
        }

        #expect(page.rows.count == 5)
        #expect(page.rows.first?.picture == nil)
    }
}
