import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A message's tap goes where the message is about, over whatever the
    /// app had open, and the one that launched the app goes there too.
    @MainActor
    struct TappedMessageTests {
        private static let theBear = 136_315
        private static let cast = "All cast and crew"

        private static func message(_ open: [String: Any]) throws -> PushMessage {
            try #require(PushMessage(userInfo: ["message": ["open": open]]))
        }

        @Test(arguments: [ShellPlaceTests.Held.closed, .tall, .wide])
        func aTapGoesOverThePageOnShow(_ held: ShellPlaceTests.Held) async throws {
            let shell = try await ShellWindow(held: held)
            defer { shell.hide() }

            shell.model.tapped(try Self.message(["screen": "series", "seriesId": Self.theBear]))
            #expect(await SnapshotWindow.frames(until: { shell.depth == 2 }, limit: 300), "\(held.name): no series opened")
            #expect(shell.model.tappedPlace == nil)

            shell.model.tapped(try Self.message(["screen": "connection", "service": "netflix"]))
            #expect(await SnapshotWindow.frames(until: { shell.depth == 3 }, limit: 300), "\(held.name): no Connected apps opened")
        }

        /// A sheet over the tabs would hide where the tap went. The page's
        /// own overlay knows its sheet has gone: it opens again.
        @Test func aSheetOnAPageGoesFirst() async throws {
            let shell = try await ShellWindow(held: .tall, launch: LaunchOptions(openSeries: Self.theBear))
            defer { shell.hide() }
            try await shell.press(Self.cast)
            try #require(await SnapshotWindow.frames(until: { shell.creditsShown }, limit: 900), "the cast never opened")

            shell.model.tapped(try Self.message(["screen": "series", "seriesId": 34_307]))

            #expect(await SnapshotWindow.frames(until: { shell.depth == 3 }, limit: 300), "no series opened")
            await SnapshotWindow.settle()
            #expect(shell.window.rootViewController?.presentedViewController == nil, "the cast is still over it")
            shell.stack?.popViewController(animated: false)
            await SnapshotWindow.settle()
            #expect(!shell.creditsShown, "the cast came back with its page")
            try await shell.press(Self.cast)
            #expect(await SnapshotWindow.frames(until: { shell.window.rootViewController?.presentedViewController != nil }, limit: 300), "the cast doesn't open again")
        }

        /// The calendar isn't there yet: the day waits for it.
        @Test(arguments: [ShellPlaceTests.Held.closed, .tall, .wide])
        func theMessageThatLaunchedTheAppOpensItsDay(_ held: ShellPlaceTests.Held) async throws {
            let calendar = try JSONDecoder().decode(ProfileCalendar.self, from: Data(DemoProfileData.calendarOwner.utf8))
            let day = try #require(calendar.days.last?.date)
            let library = LibraryNavigation(selection: .watching)
            let shell = try await ShellWindow(held: held, library: library, tapped: try Self.message(["screen": "calendar", "day": day]))
            defer { shell.hide() }

            let session = shell.model.ownerProfile
            #expect(await SnapshotWindow.frames(until: { session.calendar != nil && !session.calendarRevealWaits }, limit: 600), "\(held.name): the calendar never came")
            await SnapshotWindow.settle()
            #expect(library.selection == .calendar)
            #expect(session.selectedCalendarDay == day)
            #expect(session.selectedCalendarMonth == String(day.prefix(7)))
            // Open wide the month shows its day by itself
            if let list = SnapshotFrames.frames["calendar-day"] {
                #expect(list.minY >= 0 && list.minY < held.size.height - 80, "\(held.name): the day's list starts at \(list.minY)")
            }
            SnapshotPNG.save(shell.window, as: "message-calendar-\(held.name)")
        }
    }
}
