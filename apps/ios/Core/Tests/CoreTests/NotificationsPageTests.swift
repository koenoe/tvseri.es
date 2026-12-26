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
            "All 3 are running", "All of Tulsa King on November 27", "The Pitt today", "Severance, one to go", "@juno on Monday",
        ])
        #expect(page.rows.last?.mark == .level(.super))
        #expect(page.rows.first?.mark == .logo(image: "https://image.tmdb.org/t/p/w154/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", name: "Netflix"))
    }

    @Test func aKindOfALaterServerIsLeftOut() throws {
        let page = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json") { object in
            var rows = object["rows"] as? [[String: Any]] ?? []
            rows[1]["id"] = "birthdays"
            object["rows"] = rows
        }

        #expect(page.rows.map(\.id) == [.syncs, .episodes, .finished, .followers])
    }

    @Test func aMarkOfALaterServerLeavesItsRow() throws {
        let page = try Fixture.decode(NotificationsPage.self, "app/notifications/member.json") { object in
            var rows = object["rows"] as? [[String: Any]] ?? []
            rows[0]["mark"] = ["type": "confetti"]
            object["rows"] = rows
        }

        #expect(page.rows.count == 5)
        #expect(page.rows.first?.mark == nil)
    }
}
