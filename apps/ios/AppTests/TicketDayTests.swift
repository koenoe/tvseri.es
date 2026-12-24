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
            // "2026-11-13" at 00:00 UTC.
            let airDayFormat = ISO8601DateFormatter()
            airDayFormat.formatOptions = [.withFullDate]
            airDayFormat.timeZone = .gmt
            let airDay = try #require(airDayFormat.date(from: item.airDate))
            let dayBefore = try #require(utc.date(byAdding: .hour, value: -12, to: airDay))
            let onTheDay = try #require(utc.date(byAdding: .hour, value: 12, to: airDay))

            #expect(try await Self.label(item, today: dayBefore).contains("1 day"))
            #expect(try await Self.label(item, today: onTheDay).contains("Today"))
        }

        /// The service's logo says where it airs, from the held-tall ticket up:
        /// VoiceOver hears its name with the rest, and nothing where the
        /// ticket draws none.
        @Test func aTicketSaysTheServiceItDraws() async throws {
            let me = try JSONDecoder().decode(HomeMe.self, from: Data(DemoHomeMeData.member.utf8))
            let item = try #require(me.thisWeek.first { $0.provider != nil })
            let service = "on \(try #require(item.provider).name)"

            #expect(try await Self.label(item, in: SnapshotWindow.tall).contains(service))
            #expect(try await Self.label(item, in: SnapshotWindow.wide).contains(service))
            #expect(try await !Self.label(item, in: SnapshotWindow.closed).contains(service))
        }

        private static func label(
            _ item: HomeMe.ThisWeekItem,
            today: Date = .now,
            in pose: SnapshotWindow.Pose = SnapshotWindow.closed
        ) async throws -> String {
            let view = ScheduleTicketView(item: item)
                .environment(\.today, today)
                .environment(DemoServices.model(.signedIn))
                .padding(Spacing.page)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(view, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(10)
            let ticket = try #require(AccessibilityTree.first(in: window) { $0.contains(item.title) }, "no ticket")
            return ticket.accessibilityLabel ?? ""
        }
    }
}
