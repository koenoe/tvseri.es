import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

@MainActor
struct CalendarMonthSummaryTests {
    /// The month's summary ("4 series · 9 episodes") is a line under the
    /// month open wide and only VoiceOver's below (the web's
    /// `max-md:sr-only`): closed it took a line the board doesn't have.
    @Test func theCalendarMonthSummaryTakesALineOnlyOpenWide() throws {
        let calendar = try JSONDecoder().decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
        let month = try #require(calendar.months.first { !$0.summary.isEmpty })
        var withoutSummary = calendar
        withoutSummary.months = calendar.months.map { var copy = $0; copy.summary = ""; return copy }

        for (pose, width, wide) in [(Pose.closed, CGFloat(402), false), (.wide, CGFloat(820), true)] {
            let shown = Self.height(of: calendar, month: month.key, pose: pose, kitWide: wide, width: width)
            let hidden = Self.height(of: withoutSummary, month: month.key, pose: pose, kitWide: wide, width: width)
            if wide {
                #expect(shown > hidden + 8, "Open wide the summary took no line: \(shown) vs \(hidden)")
            } else {
                #expect(abs(shown - hidden) < 0.5, "Closed the summary took a line: \(shown) vs \(hidden)")
            }
        }
    }

    private static func height(of calendar: ProfileCalendar, month: String, pose: Pose, kitWide: Bool, width: CGFloat) -> CGFloat {
        let card = ProfileCalendarMonthCard(
            calendar: calendar,
            revision: calendar.months.map(\.summary).joined().hashValue,
            activeMonth: month,
            selectedDay: nil,
            onSelectMonth: { _ in },
            onJumpToday: {},
            onSelectDay: { _, _ in },
            onOpenNextMonth: { _ in }
        )
        .environment(\.pose, pose)
        .environment(\.kitWide, kitWide)
        .environment(DemoServices.model(.signedIn))
        return UIHostingController(rootView: card).sizeThatFits(in: CGSize(width: width, height: 4000)).height
    }
}
