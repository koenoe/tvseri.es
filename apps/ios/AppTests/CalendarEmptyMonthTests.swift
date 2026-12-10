import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// An empty month's banner (STATE-GAPS row 40): with nothing dated from
    /// it on, the web's `EmptyMonth` words and No date yet · N, which takes
    /// the page to the series still waiting for a date; with a later month
    /// dated, the way to it.
    @MainActor
    struct CalendarEmptyMonthTests {
        private final class Presses {
            var noDateYet = 0
            var nextMonth: String?
        }

        private static func show(_ calendar: ProfileCalendar, month: String, presses: Presses) throws -> UIWindow {
            let card = ProfileCalendarMonthCard(
                calendar: calendar,
                revision: 1,
                activeMonth: month,
                selectedDay: nil,
                onSelectMonth: { _ in },
                onJumpToday: {},
                onSelectDay: { _, _ in },
                onOpenNextMonth: { presses.nextMonth = $0 },
                onOpenNoDateYet: { presses.noDateYet += 1 }
            )
            .environment(\.pose, .closed)
            .environment(\.kitWide, false)
            .environment(DemoServices.model(.signedIn))
            .padding(Spacing.page)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .background(Color(.ground))
            AccessibilityTree.enable()
            return try SnapshotWindow.show(card, in: SnapshotWindow.closed)
        }

        @Test func nothingDatedAheadSaysSoAndLinksNoDateYet() async throws {
            let calendar = try JSONDecoder().decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
            #expect(calendar.noDateYet.total == 6)
            let presses = Presses()
            let window = try Self.show(calendar, month: "2027-01", presses: presses)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(10)

            #expect(AccessibilityTree.element(labelled: "Nothing is dated in January or later yet.", in: window) != nil)
            let link = try #require(AccessibilityTree.element(labelled: "No date yet · 6", in: window))
            #expect(AccessibilityTree.element(labelled: "Nothing dated this month.", in: window) == nil)

            #expect(link.accessibilityActivate())
            await SnapshotWindow.frames(3)
            #expect(presses.noDateYet == 1)
        }

        @Test func aLaterMonthDatedIsTheWayOn() async throws {
            var calendar = try JSONDecoder().decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
            // December's days in January: December empty, January dated.
            calendar.days = calendar.days.map { day in
                var moved = day
                moved.date = day.date.replacingOccurrences(of: "2026-12", with: "2027-01")
                return moved
            }
            let presses = Presses()
            let window = try Self.show(calendar, month: "2026-12", presses: presses)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(10)

            #expect(AccessibilityTree.element(labelled: "Nothing dated this month.", in: window) != nil)
            #expect(AccessibilityTree.element(labelled: "No date yet · 6", in: window) == nil)
            let jump = try #require(AccessibilityTree.element(labelled: "Jump to January", in: window))
            #expect(jump.accessibilityActivate())
            await SnapshotWindow.frames(3)
            #expect(presses.nextMonth == "2027-01")
        }
    }
}
