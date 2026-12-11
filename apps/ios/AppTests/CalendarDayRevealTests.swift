import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// In the compact month a tapped day's list sits under the month, often
    /// below the screen: the page brings it into view in every pose (owner on
    /// the Duo, 11 Dec: closed first, then open wide beside the sidebar, where
    /// a tap seemed to do nothing).
    @MainActor
    struct CalendarDayRevealTests {
        @Test func aTappedDaysListComesIntoView() async throws {
            // The poses whose day's list started below the screen: the test
            // only means something where a reveal had work to do.
            var neededAReveal: [String] = []
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let session = ProfileSession(username: "alex", region: "GB")
                let view = LibrarySplitView(
                    navigation: LibraryNavigation(selection: .calendar),
                    presenter: ProfilePresenter(session: session)
                )
                .environment(model)
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 600), "\(pose.name): no calendar")
                await SnapshotWindow.frames(20)
                guard SnapshotFrames.frames["calendar-day"] != nil else {
                    // The month form opens a day as its popover: nothing to reveal.
                    continue
                }

                let calendar = try #require(session.calendar)
                let month = try #require(session.selectedCalendarMonth)
                let lateDay = try #require(
                    calendar.days.map(\.date).filter { $0.hasPrefix(month) && $0 != session.selectedCalendarDay }.last,
                    "\(pose.name): no other day with dates"
                )
                let before = try #require(SnapshotFrames.frames["calendar-day"])
                if before.minY >= window.bounds.height - 80 { neededAReveal.append(pose.name) }
                session.revealCalendarDay(lateDay)
                await SnapshotWindow.frames(40)

                let day = try #require(SnapshotFrames.frames["calendar-day"], "\(pose.name): no day list")
                let screen = window.bounds.height
                #expect(day.minY >= 0 && day.minY < screen - 80, "\(pose.name): the day's list starts at \(day.minY) in a \(screen) pt window")
            }
            #expect(neededAReveal.contains(SnapshotWindow.wide.name), "open wide the day's list was already on screen: \(neededAReveal)")
        }
    }
}
