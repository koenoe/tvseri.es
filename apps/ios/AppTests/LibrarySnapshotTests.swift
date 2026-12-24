import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library tab in the three poses, from one model each: the hub
    /// (the landing, the menu beside it open wide) and every page, drawn for
    /// a look (`SNAPSHOT_DIR` keeps the PNGs), and what each form of History
    /// and Calendar draws.
    @MainActor
    struct LibrarySnapshotTests {
        @Test(.enabled(if: SnapshotPNG.folder != nil), arguments: [
            ("library-hub", LibraryDestination?.none),
            ("library-overview", LibraryDestination?.some(.overview)),
            ("library-calendar", LibraryDestination?.some(.calendar)),
            ("library-watching", LibraryDestination?.some(.watching)),
            ("library-up-to-date", LibraryDestination?.some(.upToDate)),
            ("library-watchlist", LibraryDestination?.some(.watchlist)),
            ("library-finished", LibraryDestination?.some(.finished)),
            ("library-favourites", LibraryDestination?.some(.favourites)),
            ("library-stopped", LibraryDestination?.some(.stopped)),
            ("library-split-history", LibraryDestination?.some(.history)),
            ("library-circle", LibraryDestination?.some(.circle)),
            ("library-year", LibraryDestination?.some(.year)),
        ])
        func theLibraryRendersInEveryPose(_ name: String, _ selection: LibraryDestination?) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: selection)
                let root = LibraryRoot(navigation: navigation).environment(model)

                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.settle(quiet: 60)
                SnapshotPNG.save(window, as: "\(name)-\(pose.name)")
            }
        }

        /// History open wide at the window's full width (the menu put away):
        /// the page is its own viewport past 768, so its rows are the web's
        /// desktop rows (an 84 pt poster), the titles whole; beside the menu
        /// they are the phone's (a 60 pt one).
        @Test func historyAtTheFullWidthDrawsTheDesktopRows() async throws {
            var heights: [Bool: [String: CGFloat]] = [:]
            for menuAway in [true, false] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let root = LibraryRoot(navigation: LibraryNavigation(selection: .history, panelHiddenWide: menuAway)).environment(model)
                let window = try SnapshotWindow.show(root, in: SnapshotWindow.wide)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames.keys.contains { $0.hasPrefix("history-row-") } }, limit: 600), "no rows")
                await SnapshotWindow.settle()
                // On screen: a row the menu's coming pushed off keeps the
                // height of its first pass, at the window's width.
                heights[menuAway] = SnapshotFrames.frames
                    .filter { $0.key.hasPrefix("history-row-") && SnapshotFrames.isShown($0.key, in: window.bounds) }
                    .mapValues(\.height)
                SnapshotPNG.save(window, as: menuAway ? "library-history-fullwidth-wide" : "library-history-column-wide")
            }
            let (whole, column) = try (#require(heights[true]), #require(heights[false]))
            let both = Set(whole.keys).intersection(column.keys)
            #expect(!both.isEmpty, "no row in both: \(whole.keys.sorted()), \(column.keys.sorted())")
            for row in both {
                #expect(whole[row] ?? 0 >= 84 + 2 * 14, "\(row) is \(whole[row] ?? 0) high across the window")
                #expect(whole[row] ?? 0 > column[row] ?? .infinity, "\(row) is \(column[row] ?? 0) high beside the menu, \(whole[row] ?? 0) without it")
            }
        }

        /// Closed, the diary's long titles and runs stay inside the page: no
        /// card ends past the month header's column (a fixed count and
        /// runtime once pushed a run's card into the side bar).
        @Test func historyClosedRowsStayInsideThePage() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let page = NavigationStack {
                LibraryHistoryPage(session: session)
                    .seriesNavigation()
            }
            .profilePresenter(ProfilePresenter(session: session))
            .environment(model)
            let frames = try await FrameParity.frames(of: page, in: SnapshotWindow.closed, height: 4000)
            let column = try #require(frames["history-month-0"], "no month header")
            let rows = frames.filter { $0.key.hasPrefix("history-row-") }
            #expect(rows.count >= 4)
            for (key, rect) in rows {
                #expect(rect.maxX <= column.maxX + 1, "\(key) ends at \(rect.maxX), past the column's \(column.maxX)")
            }
        }

        /// Open wide with the whole window (the sidebar put away), Calendar is
        /// the web's desktop month: poster cells, its own Today ‹ ›, and a day
        /// opens as the popover on its cell.
        @Test func calendarWithTheWholeWindowIsTheWebsDesktopMonth() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let presenter = ProfilePresenter(session: session)
            let page = NavigationStack {
                LibraryCalendarPage(session: session)
                    .seriesNavigation()
            }
            .environment(LibraryNavigation(selection: .calendar))
            .profilePresenter(presenter)
            .environment(model)

            let window = try SnapshotWindow.show(page, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { session.calendar != nil && SnapshotFrames.frames["calendar-month"] != nil }, limit: 600), "no month")
            await SnapshotWindow.settle()
            // The compact form's list of the picked day is the one part the month has none of.
            #expect(SnapshotFrames.frames["calendar-day"] == nil, "the compact month at the window's full width")
            SnapshotPNG.save(window, as: "library-calendar-full-wide")

            presenter.openCalendarDay(date: "2026-12-10", frame: .zero)
            await SnapshotWindow.settle()
            #expect(session.selectedCalendarDay == "2026-12-10")
            SnapshotPNG.save(window, as: "library-calendar-full-day-wide")
        }

        /// Open wide beside the sidebar, the compact month steps with its
        /// header and the months sheet's No date yet takes the page to that
        /// section.
        @Test func calendarBesideTheSidebarStepsAndJumpsToNoDateYet() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let page = HStack(spacing: 0) {
                Color.clear.frame(width: LibrarySidebarSurface.systemSidebarWidth)
                NavigationStack {
                    LibraryCalendarPage(session: session)
                        .seriesNavigation()
                }
            }
            .environment(LibraryNavigation(selection: .calendar))
            .profilePresenter(ProfilePresenter(session: session))
            .environment(model)

            let window = try SnapshotWindow.show(page, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { session.selectedCalendarDay == "2026-12-08" && SnapshotFrames.frames["calendar-day"] != nil }, limit: 600), "today isn't open under the month")
            await SnapshotWindow.settle()

            session.stepCalendarMonth(by: 1)
            await SnapshotWindow.settle()
            #expect(session.selectedCalendarMonth == "2027-01")
            SnapshotPNG.save(window, as: "library-calendar-compact-next-wide")

            let noDate = { SnapshotFrames.isShown("calendar-nodate", in: window.bounds) }
            #expect(!noDate(), "No date yet is on screen before the jump")
            session.calendarNoDateJumps += 1
            #expect(await SnapshotWindow.frames(until: noDate, limit: 200), "the jump didn't bring No date yet: \(String(describing: SnapshotFrames.frames["calendar-nodate"]))")
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "library-calendar-compact-nodate-wide")
        }

        /// Closed, the longest month name and its ⌄ stand alone on the card's
        /// row, untruncated: ‹ › are the bar's (owner, 10 Dec).
        @Test func theClosedMonthHeaderFitsSeptember() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            await session.load(.calendar, model: model, force: true)
            var calendar = try #require(session.calendar)
            let index = try #require(calendar.months.firstIndex { $0.key == "2026-12" })
            calendar.months[index].label = "September"
            let card = ProfileCalendarMonthCard(
                calendar: calendar,
                revision: 0,
                activeMonth: "2026-12",
                selectedDay: "2026-12-08",
                onSelectMonth: { _ in },
                onSelectDay: { _, _ in }
            )
            // The card's width on the closed page (beside the system's bar).
            .frame(width: 317)
            .padding(.leading, 32)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.black)
            .environment(\.pose, .closed)

            let window = try SnapshotWindow.show(card, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "library-calendar-september-closed")
        }

        /// Held tall, the menu opened as soon as the page appears stays open:
        /// nothing puts the pose's form back behind the viewer (9 Dec: a
        /// re-adopt a beat after appearing closed it again).
        @Test func heldTallOpeningTheMenuStraightAfterAppearingKeepsItOpen() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames { navigation.layout == .slideOver })
            navigation.isMenuOverPage = true
            await SnapshotWindow.frames(60)
            #expect(navigation.isMenuOverPage)
        }

        /// Unfolding from closed to held tall shows the page with the menu
        /// put away: the change of form writes nothing that opens it.
        @Test func unfoldingToHeldTallKeepsTheMenuPutAway() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .overview)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames { navigation.layout == .collapsed })
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.tall.size)
            #expect(await SnapshotWindow.frames { navigation.layout == .slideOver })
            await SnapshotWindow.frames(60)
            #expect(!navigation.isMenuOverPage)
        }

        /// The menu with Up to date after Watching, once the shelves' answer
        /// counts it: closed (the menu slid over the landing) and open wide
        /// (the sidebar beside it). The landing, so the row isn't there only
        /// because its page is shown.
        @Test func theMenuHasUpToDateClosedAndOpenWide() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .overview)
                let root = LibraryRoot(navigation: navigation).environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) }, limit: 600))
                if pose.name == "closed" { navigation.toggleMenu() }
                let row = "library-menu-row-upToDate"
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown(row, in: window.bounds) }, limit: 600), "\(pose.name): no Up to date row")
                if let upToDate = SnapshotFrames.frames[row], let watching = SnapshotFrames.frames["library-menu-row-watching"] {
                    #expect(upToDate.minY > watching.minY, "\(pose.name): Up to date sits under Watching")
                }
                await SnapshotWindow.settle()
                SnapshotPNG.save(window, as: "library-menu-up-to-date-\(pose.name)")
            }
        }

        /// Held tall, the menu button slides the menu over the page.
        @Test func heldTallTheMenuSlidesOverThePage() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: .watching)
            let root = LibraryRoot(navigation: navigation).environment(model)
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { navigation.layout == .slideOver }, limit: 600))
            navigation.toggleMenu()
            await SnapshotWindow.settle()
            #expect(navigation.isMenuOverPage)
            SnapshotPNG.save(window, as: "library-tall-menu-tall")
            navigation.select(.finished)
            #expect(!navigation.isMenuOverPage)
        }
    }
}
