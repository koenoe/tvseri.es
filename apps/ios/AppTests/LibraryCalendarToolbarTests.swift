import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Calendar's month controls are the page's toolbar items (owner on
    /// the Duo, 10 Dec: actions are native toolbar buttons, as Back): Today,
    /// then ‹ › as one group, in every pose and on a member's Calendar alike;
    /// the month's card keeps only its name.
    @MainActor
    struct LibraryCalendarToolbarTests {
        private static let controls = ["Today", "Previous month", "Next month"]

        enum Whose: String, CaseIterable, Sendable {
            case yours, member
        }

        // MARK: - What the items say

        @Test func beforeTheAnswerEveryControlIsThereAndOff() {
            let session = ProfileSession(username: "alex", region: "GB")
            for form in [LibraryCalendarForm.compact, .month] {
                let bar = LibraryCalendarToolbar(session: session, form: form)
                #expect(bar.entries.map(\.item) == [.today, .previous, .next, .filter])
                #expect(bar.entries.map(\.isEnabled) == [false, false, false, false], "\(form)")
                #expect(bar.priority == .high)
            }
        }

        /// Today is off where it would change nothing, and ‹ › at the
        /// window's ends; a day picked away from today brings Today back
        /// where the day shows under the month.
        @Test func todayAndTheStepsFollowWhatTheyWouldChange() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            await session.load(.calendar, model: model, force: true)
            let calendar = try #require(session.calendar)
            session.openCalendarDayIfNone()

            let onToday = LibraryCalendarToolbar(session: session, form: .compact)
            #expect(!onToday.today.isEnabled)
            // Closed, Today also brings the day's list back, so it stays on.
            #expect(LibraryCalendarToolbar(session: session, form: .compact, revealsDay: true).today.isEnabled)
            #expect(onToday.next.isEnabled == session.canStepCalendarMonth(by: 1))
            #expect(onToday.previous.isEnabled == session.canStepCalendarMonth(by: -1))

            let month = try #require(session.selectedCalendarMonth)
            let otherDay = try #require(calendar.days.map(\.date).first { $0.hasPrefix(month) && $0 != session.selectedCalendarDay })
            session.selectCalendarDay(otherDay)
            #expect(LibraryCalendarToolbar(session: session, form: .compact).today.isEnabled)
            #expect(LibraryCalendarToolbar(session: session, form: .compact).today.isEnabled)
            #expect(!LibraryCalendarToolbar(session: session, form: .month).today.isEnabled)

            session.stepCalendarMonth(by: 1)
            let later = LibraryCalendarToolbar(session: session, form: .month)
            #expect(later.today.isEnabled)
            #expect(later.previous.isEnabled)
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
                SnapshotFrames.frames = [:]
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

                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"].map({ URL(filePath: $0) }) {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try #require(SnapshotWindow.draw(window).pngData())
                        .write(to: folder.appending(path: "library-calendar-toolbar-\(whose.rawValue)-\(pose.name).png"))
                }
            }
        }

        /// ‹ in the bar moves the page's month back, and Today returns.
        @Test func theBarsStepsMoveThePagesMonth() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let (view, session) = Self.library(.yours, model: model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 600))
            await SnapshotWindow.frames(10)
            let start = try #require(session.selectedCalendarMonth)
            // Closed, Today stays on with today picked: it also brings the day's list back into view.
            #expect(ToolbarItems.enabled("Today", in: window) == true, "Today on today, closed: \(ToolbarItems.describe(window))")
            #expect(ToolbarItems.enabled("Next month", in: window) == true)

            session.stepCalendarMonth(by: 1)
            await SnapshotWindow.frames(10)
            #expect(session.selectedCalendarMonth != start)
            #expect(ToolbarItems.enabled("Today", in: window) == true, "Today off a month on: \(ToolbarItems.describe(window))")
            #expect(ToolbarItems.enabled("Previous month", in: window) == true)
        }

        /// Yours: the tab's split view at Calendar. A member's: their Library
        /// over the tab (`MemberLibrary`), the same page.
        private static func library(_ whose: Whose, model: AppModel) -> (AnyView, ProfileSession) {
            switch whose {
            case .yours:
                let session = ProfileSession(username: "alex", region: "GB")
                let view = LibrarySplitView(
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
