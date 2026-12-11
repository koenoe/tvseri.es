import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library's sidebar is navigation only, the same on every page, and
    /// a page's options are a sheet from its toolbar in every pose (owner,
    /// 10 Dec: "the dynamic side menu" swapped History's, Calendar's and Your
    /// year's options in for the menu).
    @MainActor
    struct LibraryStaticSidebarTests {
        /// Open wide the sidebar beside every page, the landing too, is the
        /// one menu: the identity at its head, in the same place.
        @Test func theSidebarIsTheSameMenuOnEveryPage() async throws {
            var sidebars: [LibraryDestination: CGRect] = [:]
            for destination in [LibraryDestination.overview] + LibraryDestination.menu {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: destination)
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.wide)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "\(destination): no menu identity; on screen \(SnapshotFrames.mounted["library-identity"] ?? 0)× at \(String(describing: SnapshotFrames.frames["library-identity"]))")
                sidebars[destination] = SnapshotFrames.frames["library-sidebar"]
            }
            let first = try #require(sidebars[.overview])
            for (destination, frame) in sidebars {
                #expect(abs(frame.minY - first.minY) < 1 && abs(frame.width - first.width) < 1, "\(destination): the sidebar at \(frame), the landing's at \(first)")
            }
        }

        /// Each page's options are its toolbar button, live once the page has
        /// landed, closed, held tall and open wide: a shelf's and History's
        /// Filter, Your year's too (its years and sort).
        @Test(arguments: [
            (LibraryDestination.watching, "Filter"),
            (LibraryDestination.history, "Filter"),
            (LibraryDestination.year, "Filter"),
            (LibraryDestination.calendar, "Filter"),
        ])
        func eachPagesOptionsAreItsToolbarButtonInEveryPose(_ destination: LibraryDestination, _ label: String) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: destination)
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: pose)
                defer { window.isHidden = true }
                let found = await SnapshotWindow.frames(until: { ToolbarItems.enabled(label, in: window) == true }, limit: 400)
                #expect(found, "\(destination) \(pose.name): no live \(label); bar: \(ToolbarItems.describe(window))")
            }
        }

        /// A page's bar holds only the page's own actions (owner, 10 Dec):
        /// no Settings, Edit profile, Share or Follow on History, yours or a
        /// member's, in any pose; the menu button leads in every pose.
        @Test func aPagesBarHoldsOnlyItsOwnActions() async throws {
            let profileActions = ["Settings", "Edit profile", "Follow", "Following"]
            for pose in SnapshotWindow.all {
                for member in [false, true] {
                    let model = DemoServices.model(.signedIn)
                    await model.refresh()
                    let navigation = LibraryNavigation(selection: .history)
                    let root: AnyView = member
                        ? AnyView(MemberLibrary(session: ProfileSession(username: "mara"), navigation: navigation).environment(model))
                        : AnyView(LibraryRoot(navigation: navigation).environment(model))
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    let name = "\(pose.name) \(member ? "member" : "yours")"
                    #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Filter", in: window) == true }, limit: 400), "\(name): no Filter")
                    let labels = ToolbarItems.shown(in: window).map(\.label)
                    #expect(!labels.contains { label in profileActions.contains(label) || label.hasPrefix("Share") }, "\(name): a profile action on History's bar: \(labels)")
                    let menuButton = pose.name == SnapshotWindow.wide.name ? "Hide menu" : "Show menu"
                    #expect(labels.contains(menuButton), "\(name): no \(menuButton): \(labels)")
                }
            }
        }

        /// Your Settings is the gear beside your identity in the menu, shown
        /// open wide beside every page; a member's menu has none.
        @Test func settingsIsTheGearBesideYourIdentity() async throws {
            for member in [false, true] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                AccessibilityTree.enable()
                let navigation = LibraryNavigation(selection: .watching)
                let root: AnyView = member
                    ? AnyView(MemberLibrary(session: ProfileSession(username: "mara"), navigation: navigation).environment(model))
                    : AnyView(LibraryRoot(navigation: navigation).environment(model))
                let window = try SnapshotWindow.show(root, in: SnapshotWindow.wide)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-identity", in: window.bounds) }, limit: 300), "no menu identity; on screen \(SnapshotFrames.mounted["library-identity"] ?? 0)× at \(String(describing: SnapshotFrames.frames["library-identity"]))")
                await SnapshotWindow.frames(10)
                let gear = AccessibilityTree.element(labelled: "Settings", in: window)
                #expect((gear != nil) == !member, member ? "a gear in a member's menu" : "no gear beside your identity")
                if let gear, let identity = SnapshotFrames.frames["library-identity"] {
                    let frame = AccessibilityTree.frame(of: gear, in: window)
                    #expect(abs(frame.midY - identity.midY) < 24, "the gear at \(frame), the identity at \(identity)")
                }
            }
        }

        /// Open wide the grid follows the sidebar (owner, 10 Dec): three
        /// across beside it, four with it closed.
        @Test func openWideTheGridFollowsTheSidebar() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .watching)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            func across() -> Int? {
                guard let tiles = SnapshotFrames.frames["library-tiles"], let tile = SnapshotFrames.frames["library-tile"], tile.width > 1 else { return nil }
                return Int((tiles.width / tile.width).rounded(.down))
            }
            #expect(await SnapshotWindow.frames(until: { across() == 3 }, limit: 400), "beside the sidebar: \(across() ?? 0) across")
            navigation.toggleMenu()
            #expect(await SnapshotWindow.frames(until: { across() == 4 }, limit: 200), "sidebar closed: \(across() ?? 0) across")
            try save(window, "library-watching-sidebar-closed-wide")
            navigation.toggleMenu()
            #expect(await SnapshotWindow.frames(until: { across() == 3 }, limit: 200), "reopened: \(across() ?? 0) across")
        }

        private func save(_ window: UIWindow, _ name: String) throws {
            guard let dir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let folder = URL(filePath: dir)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "\(name).png"))
        }

        /// Calendar's months are its Filter sheet, the same in every pose
        /// (the presenter's one overlay).
        @Test func calendarsMonthsAreTheSameSheetInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let navigation = LibraryNavigation(selection: .calendar)
                let presenter = ProfilePresenter(session: model.ownerProfile)
                let window = try SnapshotWindow.show(LibrarySplitView(navigation: navigation, presenter: presenter).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { model.ownerProfile.calendar != nil && SnapshotFrames.frames["calendar-month"] != nil }, limit: 400), "\(pose.name): no month")
                #expect(SnapshotFrames.frames["calendar-months"] == nil, "\(pose.name): the months out before anything opened them")
                presenter.open(.calendarMonths)
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["calendar-months"] != nil }, limit: 200), "\(pose.name): the months sheet didn't show")
            }
        }

        /// A ticket in the calendar day's popover (open wide), card (closed)
        /// and sheet (held tall) opens its series on the Library's stack: the
        /// day sits outside the page's stack, so a plain link pushed nothing
        /// (owner, 10 Dec).
        @Test func aTicketInTheDayOverlayPushesItsSeriesInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                AccessibilityTree.enable()
                let navigation = LibraryNavigation(selection: .calendar)
                let session = model.ownerProfile
                let presenter = ProfilePresenter(session: session)
                let window = try SnapshotWindow.show(LibrarySplitView(navigation: navigation, presenter: presenter).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 400))
                let calendar = try #require(session.calendar)
                let day = try #require(calendar.days.first { !$0.tickets.isEmpty })
                let ticket = try #require(day.tickets.first)
                let title = try #require(calendar.shows.first { $0.seriesId == ticket.seriesId }?.title)

                presenter.openCalendarDay(date: day.date, frame: CGRect(x: 40, y: 200, width: 60, height: 60))
                var element: NSObject?
                _ = await SnapshotWindow.frames(until: {
                    element = AccessibilityTree.first(in: window) { $0.hasPrefix("\(title), ") }
                    return element != nil
                }, limit: 200)
                let found = try #require(element, "\(pose.name): no ticket for \(title) in the day")
                #expect(navigation.path.isEmpty)
                found.accessibilityActivate()
                #expect(await SnapshotWindow.frames(until: { navigation.path.count == 1 }, limit: 120), "\(pose.name): the ticket pushed nothing")
            }
        }
    }
}
