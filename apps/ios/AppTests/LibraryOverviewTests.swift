import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The Library's structure (LIBRARY-STRUCTURE-10DEC): the rows in the web's
/// tab order, the identity above them as the way to the landing (owner,
/// 10 Dec: no Overview row), and the rule for where your identity goes.
@MainActor
struct LibraryStructureTests {
    @Test func theRowsFollowTheWebsTabs() {
        #expect(LibraryDestination.menu == [
            .calendar, .watching, .upToDate, .watchlist, .stopped, .finished, .favourites,
            .history, .circle, .year,
        ])
        #expect(LibraryDestination.menu.map { $0.title(isOwner: true) } == [
            "Calendar", "Watching", "Up to date", "Watchlist", "Stopped", "Finished", "Favourites",
            "History", "Circle", "Your year",
        ])
        #expect(!LibraryDestination.menu.contains(.overview), "the identity is the way to the landing")
    }

    /// The shelf rows keep the web's shelf order (`LIBRARY_SHELVES` in
    /// `packages/schemas/src/library-page.ts`) for every shelf the menu has.
    @Test func theShelfRowsKeepTheWebsShelfOrder() {
        let web = ["watching", "up-to-date", "watchlist", "stopped", "finished", "favourites", "all"]
        #expect(ProfileLibrary.Shelf.displayCases.map(\.rawValue) == web)
        let rows = LibraryDestination.menu.compactMap(\.shelf)
        #expect(rows == ProfileLibrary.Shelf.displayCases.filter(rows.contains))
        #expect(LibraryDestination.menu.firstIndex(of: .upToDate) == LibraryDestination.menu.firstIndex(of: .watching).map { $0 + 1 })
    }

    /// Every shelf has its own page: a link to one lands there, and the
    /// page reads that shelf.
    @Test func everyShelfMapsToItsOwnPage() {
        for shelf in ProfileLibrary.Shelf.displayCases {
            #expect(LibraryDestinationView.destination(for: shelf).shelf == shelf, "\(shelf)")
        }
        #expect(LibraryDestinationView.destination(for: .upToDate) == .upToDate)
        #expect(LibraryDestinationView.destination(for: .unknown) == .watching)
    }

    /// A member's Library has the same rows (the web hides no tab from a
    /// visitor); only the year takes the web's tab name. Signed out the web
    /// serves a profile's Stats alone, so that's the one row and the page.
    @Test func aMembersRowsAreYoursWithTheirYearAsStats() {
        // Up to date waits for an answer that counts it.
        #expect(LibraryDestination.menu(signedIn: true) == LibraryDestination.menu.filter { $0 != .upToDate })
        #expect(LibraryDestination.menu.map { $0.title(isOwner: false) } == [
            "Calendar", "Watching", "Up to date", "Watchlist", "Stopped", "Finished", "Favourites",
            "History", "Circle", "Stats",
        ])
        #expect(LibraryDestination.menu(signedIn: false) == [.year])
        #expect(LibraryDestination.first(signedIn: false) == .year)
        #expect(LibraryDestination.first(signedIn: true) == .overview)
    }

    /// The bar's identity pill follows the menu, not the pose (owner,
    /// 11 Dec): there whenever the menu, headed by the identity, isn't.
    @Test func theBarsIdentityShowsWhereTheMenuIsnt() {
        let navigation = LibraryNavigation(selection: .overview)
        #expect(!navigation.identityInBar(in: .sideBySide))
        #expect(navigation.identityInBar(in: .slideOver))
        #expect(navigation.identityInBar(in: .collapsed))
        navigation.toggleMenu()
        #expect(navigation.identityInBar(in: .sideBySide), "open wide, the sidebar closed")
        navigation.adopt(.collapsed)
        navigation.setClosedMenu(true)
        #expect(!navigation.identityInBar(in: .collapsed), "closed, the menu card open")
    }
}

extension WindowSuites {
    /// The Library's Overview in every pose, loaded and as its ghost, and
    /// your identity drawn once in each state of the doc's table.
    @MainActor
    struct LibraryOverviewTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let lanes = ["almostDone", "seasonLedger", "paused", "outNow", "catchingUp", "comingUp", "circle"]
        /// Overview's blocks, top to bottom, in the web's order.
        /// The web's overview, Home's series and all (owner, 11 Dec).
        private static let blocks = ["overview-main", "overview-favourites", "overview-recent", "overview-tail"]
        /// Drawn inside the main block: Up next's hero; never In progress
        /// (the web's overview has none: the Watching shelf holds it).
        private static let inMain = ["overview-up-next", "overview-in-progress"]

        /// The doc's table, each state with where the identity shows: the
        /// compact one in the menu, the full one on Overview.
        enum State: String, CaseIterable {
            case wideMenu, widePanelHidden, wideOtherPage, wideMember, tallMenu, tallOtherPage, closedMenu, closedOverview

            @MainActor var pose: SnapshotWindow.Pose {
                switch self {
                case .wideMenu, .widePanelHidden, .wideOtherPage, .wideMember: SnapshotWindow.wide
                case .tallMenu, .tallOtherPage: SnapshotWindow.tall
                case .closedMenu, .closedOverview: SnapshotWindow.closed
                }
            }

            var selection: LibraryDestination? {
                switch self {
                case .wideOtherPage, .tallOtherPage: .history
                default: .overview
                }
            }

            // The sidebar is the same menu on every page (owner, 10 Dec).
            var menuIdentity: Bool { [.wideMenu, .wideOtherPage, .wideMember, .tallMenu, .tallOtherPage, .closedMenu].contains(self) }
            // The bar's pill wherever the menu isn't on screen (owner,
            // 11 Dec); the landing itself never draws a header.
            var pill: Bool { [.widePanelHidden, .closedOverview].contains(self) }
        }

        @Test(arguments: State.allCases)
        func yourIdentityShowsOnce(_ state: State) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let navigation = LibraryNavigation(selection: state.selection)
            if state == .widePanelHidden { navigation.toggleMenu() }
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let members = MemberLibraries()
            let path = Binding { navigation.path } set: { navigation.path = $0 }
            let root = LibraryRoot(navigation: navigation).memberLibraries(members, path: path).environment(model)
            let window = try SnapshotWindow.show(root, in: state.pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))
            switch state {
            case .wideMember:
                // A member's Library over yours is the one Library: their
                // identity in their menu, none on their Overview.
                members.open("mara", signedIn: true, on: path)
                try await Task.sleep(for: .milliseconds(1500))
            case .tallMenu, .tallOtherPage:
                navigation.isMenuOverPage = true
                try await Task.sleep(for: .milliseconds(1000))
            case .closedMenu:
                navigation.setClosedMenu(true)
                try await Task.sleep(for: .milliseconds(1000))
            default:
                break
            }
            try save(window, name: "library-identity-\(state.rawValue)")

            let bounds = window.bounds
            #expect(SnapshotFrames.isShown("library-identity", in: bounds) == state.menuIdentity, "menu")
            #expect(!SnapshotFrames.isShown("overview-identity", in: bounds), "a header on the landing")
            let pill = ToolbarItems.shown(in: window).contains { $0.label.hasPrefix("@") }
            #expect(pill == state.pill, "the bar's identity pill: \(ToolbarItems.describe(window))")
        }

        /// Overview in every pose: every section in the web's order and every
        /// lane drawn (10 Dec: Out now, Coming up and the rest were drawn
        /// nowhere in the Library).
        @Test func overviewDrawsEverySectionInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                try await walk(model: model, pose: pose, prefix: "", name: "library-overview-\(pose.name)")
            }
        }

        /// Its ghost while the overview reads: the same sections and lanes,
        /// in the same order, on the placeholder answer.
        @Test func overviewsGhostMirrorsItInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn, hanging: ["/api/app/u/alex/overview"])
                await model.refresh()
                try await walk(model: model, pose: pose, prefix: "placeholder-", name: "library-overview-ghost-\(pose.name)")
            }
        }

        /// The calendar's ghost held tall: every day's posters, the lead and
        /// the ones fanned behind it, are flat ghosts (11 Dec: shaded and
        /// dimmed behind the lead, darker than the rest).
        @Test func theCalendarsGhostDrawsFlatPosters() async throws {
            let model = DemoServices.model(.signedIn, hanging: ["/api/app/u/alex/calendar"])
            await model.refresh()
            let navigation = LibraryNavigation(selection: .calendar)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))
            try save(window, name: "library-calendar-ghost-tall")
        }

        /// Shows Overview in `pose`, scrolls through it saving a PNG per
        /// screen, and checks its blocks' order and that every lane drew.
        private func walk(model: AppModel, pose: SnapshotWindow.Pose, prefix: String, name: String) async throws {
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .overview)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))

            // Where each block first shows while scrolling down: the screen
            // (slice) and its top on it. A lazy stack re-lays blocks out of
            // sight, so only what's on screen together is compared.
            var tops: [String: CGFloat] = [:]
            var offset: CGFloat = 0
            var slice = 0
            let bounds = window.bounds
            func collect() {
                for key in Self.blocks + Self.inMain + Self.lanes.map({ "owner-lane-\($0)" }) where tops[key] == nil {
                    if SnapshotFrames.isShown(prefix + key, in: bounds), let frame = SnapshotFrames.frames[prefix + key] {
                        tops[key] = CGFloat(slice) * 100_000 + frame.minY
                    }
                }
            }
            collect()
            try save(window, name: "\(name)-s0")
            if let scroll = SnapshotWindow.primaryScroll(in: window) {
                // Read the end on every step: the lazy stack's first size is
                // an estimate, and an offset past the real end draws blank.
                func maxY() -> CGFloat { max(0, scroll.contentSize.height - scroll.bounds.height) }
                while offset < maxY() {
                    offset = min(maxY(), offset + pose.size.height * 0.8)
                    scroll.setContentOffset(CGPoint(x: 0, y: offset), animated: false)
                    await SnapshotWindow.frames(20)
                    slice += 1
                    collect()
                    try save(window, name: "\(name)-s\(slice)")
                }
            }

            for lane in Self.lanes {
                #expect(tops["owner-lane-\(lane)"] != nil, "\(pose.name): \(lane) isn't drawn")
            }
            let order = Self.blocks.compactMap { tops[$0] }
            #expect(order.count == Self.blocks.count, "\(pose.name): drew \(tops.keys.sorted())")
            #expect(order == order.sorted(), "\(pose.name): blocks out of order")
            // Up next's hero, then the lanes, then From your circle, then
            // Favourites; In progress is the Watching shelf's.
            #expect(tops["overview-in-progress"] == nil, "\(pose.name): In progress is drawn on the landing")
            if let upNext = tops["overview-up-next"], let almostDone = tops["owner-lane-almostDone"],
               let paused = tops["owner-lane-paused"], let outNow = tops["owner-lane-outNow"],
               let comingUp = tops["owner-lane-comingUp"], let circle = tops["owner-lane-circle"],
               let favourites = tops["overview-favourites"] {
                #expect(upNext < almostDone)
                #expect(almostDone < circle && outNow < circle && comingUp < circle)
                #expect(outNow < comingUp)
                #expect(circle < favourites)
                // Stacked, the web's order: the left column, then the right.
                if pose.name != "wide" { #expect(paused < outNow) }
            } else {
                Issue.record("\(pose.name): Up next, a lane or Favourites isn't drawn: \(tops.keys.sorted())")
            }
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            let png = try #require(SnapshotWindow.draw(window).pngData())
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try png.write(to: folder.appending(path: "\(name).png"))
        }
    }
}
