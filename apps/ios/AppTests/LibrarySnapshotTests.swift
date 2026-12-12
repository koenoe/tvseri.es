import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library tab in the three poses, from one model each: the hub
    /// (the landing, the menu beside it open wide) and every page.
    /// `SNAPSHOT_DIR` keeps the PNGs.
    @MainActor
    struct LibrarySnapshotTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test(arguments: [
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
                try await Task.sleep(for: .milliseconds(1500))

                // Folding never drops the place: the model above the split view holds it.
                #expect(navigation.selection == selection)
                // Held tall the page shows first, the menu put away.
                if pose.name == "tall" {
                    #expect(!navigation.isMenuOverPage)
                }

                let image = SnapshotWindow.draw(window)
                #expect(image.size == pose.size)
                let png = try #require(image.pngData())
                #expect(!png.isEmpty)
                if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try png.write(to: folder.appending(path: "\(name)-\(pose.name).png"))
                }
            }
        }

        /// History open wide at the window's full width (the menu put away):
        /// the page is its own viewport past 768, so its rows are the web's
        /// desktop rows, the titles whole; beside the menu
        /// (`library-split-history` above) the rows take the phone's two lines.
        @Test func historyAtTheFullWidthDrawsTheDesktopRows() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            let page = NavigationStack {
                LibraryHistoryPage(session: session)
                    .seriesNavigation()
            }
            .profilePresenter(ProfilePresenter(session: session))
            .environment(model)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(page, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))
            let png = try #require(SnapshotWindow.draw(window).pngData())
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try png.write(to: folder.appending(path: "library-history-fullwidth-wide.png"))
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
            try await Task.sleep(for: .milliseconds(1500))
            #expect(session.calendar != nil)
            try write(SnapshotWindow.draw(window), as: "library-calendar-full-wide")

            presenter.openCalendarDay(date: "2026-12-10", frame: .zero)
            try await Task.sleep(for: .milliseconds(800))
            #expect(session.selectedCalendarDay == "2026-12-10")
            try write(SnapshotWindow.draw(window), as: "library-calendar-full-day-wide")
        }

        /// Open wide beside the sidebar, the compact month steps with its
        /// header and the months sheet's No date yet takes the page to that
        /// section.
        @Test func calendarBesideTheSidebarStepsAndJumpsToNoDateYet() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", region: "GB")
            // The detail column beside the hub's 431 pt sidebar.
            let page = HStack(spacing: 0) {
                Color.clear.frame(width: 431)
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
            try await Task.sleep(for: .milliseconds(1500))
            #expect(session.selectedCalendarDay == "2026-12-08")

            session.stepCalendarMonth(by: 1)
            try await Task.sleep(for: .milliseconds(800))
            #expect(session.selectedCalendarMonth == "2027-01")
            try write(SnapshotWindow.draw(window), as: "library-calendar-compact-next-wide")

            session.calendarNoDateJumps += 1
            try await Task.sleep(for: .milliseconds(800))
            try write(SnapshotWindow.draw(window), as: "library-calendar-compact-nodate-wide")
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
                onSelectDay: { _, _ in },
                onOpenNextMonth: { _ in }
            )
            // The card's width on the closed page (beside the system's bar).
            .frame(width: 317)
            .padding(.leading, 32)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.black)
            .environment(\.pose, .closed)

            let window = try SnapshotWindow.show(card, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(800))
            try write(SnapshotWindow.draw(window), as: "library-calendar-september-closed")
        }

        private func write(_ image: UIImage, as name: String) throws {
            let png = try #require(image.pngData())
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try png.write(to: folder.appending(path: "\(name).png"))
            }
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
        /// put away: the split view's compact-to-regular change writes
        /// nothing that opens it.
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
                SnapshotFrames.frames = [:]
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
                try await Task.sleep(for: .milliseconds(800))
                let png = try #require(SnapshotWindow.draw(window).pngData())
                if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try png.write(to: folder.appending(path: "library-menu-up-to-date-\(pose.name).png"))
                }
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
            try await Task.sleep(for: .milliseconds(1200))
            navigation.toggleMenu()
            try await Task.sleep(for: .milliseconds(800))
            #expect(navigation.isMenuOverPage)
            let png = try #require(SnapshotWindow.draw(window).pngData())
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try png.write(to: folder.appending(path: "library-tall-menu-tall.png"))
            }
            navigation.select(.finished)
            #expect(!navigation.isMenuOverPage)
        }
    }
}
