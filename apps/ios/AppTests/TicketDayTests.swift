import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A This week ticket (Home's, Overview's Coming up) counts its days
    /// from the app's UTC day (`\.today`, `DayClock`), so a page left open
    /// past midnight moves on (STATE-GAPS row 21).
    @MainActor
    struct TicketDayTests {
        @Test func aTicketCountsFromTheAppsDay() async throws {
            let me = try JSONDecoder().decode(HomeMe.self, from: Data(DemoHomeMeData.member.utf8))
            let item = try #require(me.thisWeek.first)
            var utc = Calendar(identifier: .gregorian)
            utc.timeZone = .gmt
            let airDay = try #require(ISO8601DateFormatter.airDay.date(from: item.airDate))
            let dayBefore = try #require(utc.date(byAdding: .hour, value: -12, to: airDay))
            let onTheDay = try #require(utc.date(byAdding: .hour, value: 12, to: airDay))

            #expect(try await Self.label(item, today: dayBefore).contains("1 day"))
            #expect(try await Self.label(item, today: onTheDay).contains("Today"))
        }

        private static func label(_ item: HomeMe.ThisWeekItem, today: Date) async throws -> String {
            let view = ScheduleTicketView(item: item)
                .environment(\.today, today)
                .environment(DemoServices.model(.signedIn))
                .padding(Spacing.page)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(10)
            let ticket = try #require(AccessibilityTree.first(in: window) { $0.contains(item.title) }, "no ticket")
            return ticket.accessibilityLabel ?? ""
        }
    }
}

private extension ISO8601DateFormatter {
    /// "2026-12-11" at 00:00 UTC.
    static let airDay: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withFullDate]
        formatter.timeZone = .gmt
        return formatter
    }()
}
