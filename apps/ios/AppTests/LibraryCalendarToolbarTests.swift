import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Calendar's month controls are the page's toolbar items (owner on
    /// the Duo, 10 Dec: actions are native toolbar buttons, as Back): ‹ › as
    /// one group, then Filter, whose sheet starts with Today (owner, 11 Dec), in every pose and on a member's Calendar alike;
    /// the month's card keeps only its name.
    @MainActor
    struct LibraryCalendarToolbarTests {
        private static let controls = ["Previous month", "Next month"]

        enum Whose: String, CaseIterable, Sendable {
            case yours, member
        }

        // MARK: - What the items do

        /// Today is the months sheet's first row, not a bar item: a month on,
        /// it brings today's month back and its day's list into view.
        @Test func theSheetsTodayBringsTodayBack() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            await session.load(.calendar, model: model, force: true)
            session.openCalendarDayIfNone()
            let start = try #require(session.selectedCalendarMonth)
            session.stepCalendarMonth(by: 1)
            let reveals = session.calendarDayReveals
            var closed = false
            let window = try SnapshotWindow.show(LibraryCalendarMonthsSheet(session: session, asSheet: false) { closed = true }, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(20)
            let today = try #require(AccessibilityTree.element(labelled: "Today", in: window), "no Today row in the sheet")
            #expect(today.accessibilityActivate())
            await SnapshotWindow.frames(5)
            #expect(session.selectedCalendarMonth == start)
            #expect(session.calendarDayReveals == reveals + 1)
            #expect(closed)
        }

        // MARK: - Where they are

        /// In each pose, yours and a member's: the three controls are the
        /// bar's, and the month's card carries none of them, only its name.
        /// Closed, where a test window draws the Duo's bar beside the card,
        /// no control lies in the card's frame, so the window's count of each
        /// is the bar's own (SwiftUI exposes a bar item several times). Held
        /// tall and open wide the test window draws that bar where the closed
        /// display has it, over the card, so there the count must match.
        @Test(arguments: Whose.allCases)
        func theBarHoldsTheMonthControlsAndTheCardNone(_ whose: Whose) async throws {
            AccessibilityTree.enable()
            var barCount: [String: Int] = [:]
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let (view, session) = Self.library(whose, model: model)
                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 600), "\(pose.name): no calendar")
                await SnapshotWindow.frames(20)

                let bar = ToolbarItems.describe(window)
                for control in Self.controls {
                    #expect(ToolbarItems.enabled(control, in: window) != nil, "\(whose) \(pose.name): no \(control) in the bar: \(bar)")
                }
                let card = try #require(
                    SnapshotFrames.frames["calendar-week"] ?? SnapshotFrames.frames["calendar-month"],
                    "\(whose) \(pose.name): no month card"
                )
                // The frames agree: the month's name is found in the card.
                let calendar = try #require(session.calendar)
                let shown = try #require(calendar.months.first { $0.key == session.selectedCalendarMonth })
                let name = "\(shown.label) \(String(shown.year))"
                let names = AccessibilityTree.elements(in: window) { $0.hasPrefix(name) }
                #expect(names.contains { AccessibilityTree.frame(of: $0, in: window).intersects(card) }, "\(whose) \(pose.name): no \(name) in the card")

                let found = AccessibilityTree.elements(in: window) { Self.controls.contains($0) }
                let counts = Dictionary(grouping: found.compactMap(\.accessibilityLabel)) { $0 }.mapValues(\.count)
                if pose.name == SnapshotWindow.closed.name {
                    let inCard = found.filter { AccessibilityTree.frame(of: $0, in: window).intersects(card) }
                    #expect(inCard.isEmpty, "\(whose) closed: the card draws its own \(inCard.compactMap(\.accessibilityLabel))")
                    #expect(Set(counts.keys) == Set(Self.controls), "\(whose) closed: the tree has no \(Self.controls) (\(counts))")
                    barCount = counts
                } else {
                    #expect(counts == barCount, "\(whose) \(pose.name): \(counts) against the bar's \(barCount): the card draws its own")
                }

                SnapshotPNG.save(window, as: "library-calendar-toolbar-\(whose.rawValue)-\(pose.name)")
            }
        }

        /// Every control is there from the first frame, off until the answer.
        /// › in the bar moves the page's month on, and ‹ comes on; both are
        /// off at the window's ends.
        @Test func theBarsStepsMoveThePagesMonth() async throws {
            let model = DemoServices.model(.signedIn, latency: .seconds(3))
            await model.refresh()
            let (view, session) = Self.library(.yours, model: model)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(6)
            #expect(session.calendar == nil, "the answer came too soon to see the first frames")
            for control in Self.controls + ["Filter"] {
                #expect(ToolbarItems.enabled(control, in: window) == false, "\(control) while loading: \(ToolbarItems.describe(window))")
            }
            #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 1200))
            await SnapshotWindow.frames(10)
            #expect(ToolbarItems.enabled("Filter", in: window) == true)
            let start = try #require(session.selectedCalendarMonth)
            #expect(ToolbarItems.enabled("Today", in: window) == nil, "Today is the sheet's, not the bar's: \(ToolbarItems.describe(window))")
            #expect(ToolbarItems.enabled("Next month", in: window) == true)

            let months = try #require(session.calendar).months.map(\.key)
            let after = months[try #require(months.firstIndex(of: start)) + 1]
            let next = try #require(AccessibilityTree.element(labelled: "Next month", in: window))
            #expect(ToolbarItems.press(next, in: window))
            #expect(await SnapshotWindow.frames(until: { session.selectedCalendarMonth == after }, limit: 60), "› went to \(session.selectedCalendarMonth ?? "no month")")
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Previous month", in: window) == true }, limit: 60))
            let previous = try #require(AccessibilityTree.element(labelled: "Previous month", in: window))
            #expect(ToolbarItems.press(previous, in: window))
            #expect(await SnapshotWindow.frames(until: { session.selectedCalendarMonth == start }, limit: 60), "‹ went to \(session.selectedCalendarMonth ?? "no month")")

            while session.canStepCalendarMonth(by: 1) { session.stepCalendarMonth(by: 1) }
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Next month", in: window) == false }, limit: 60), "› past the last month")
            while session.canStepCalendarMonth(by: -1) { session.stepCalendarMonth(by: -1) }
            #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Previous month", in: window) == false }, limit: 60), "‹ past the first month")
        }

        /// Yours: the tab at Calendar. A member's: their Library
        /// over the tab (`MemberLibrary`), the same page.
        private static func library(_ whose: Whose, model: AppModel) -> (AnyView, ProfileSession) {
            switch whose {
            case .yours:
                let session = ProfileSession(username: "alex", region: "GB")
                let view = OwnerLibrary(
                    navigation: LibraryNavigation(selection: .calendar),
                    presenter: ProfilePresenter(session: session)
                )
                .environment(model)
                return (AnyView(view), session)
            case .member:
                let session = ProfileSession(username: "mara", region: "GB")
                let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: .calendar))
                    .environment(model)
                return (AnyView(view), session)
            }
        }
    }
}
