import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A member's Library is pushed on the stack it was opened from (Home's,
    /// your Library's page column), as every other page: the system's
    /// push and pop, and the stack keeps where you were. A split view can't
    /// be pushed (`UISplitViewController`'s docs; 10 Dec it drew blank
    /// closed), so closed it is their root list with the page pushed over
    /// it, and held tall and open wide one page with their menu.
    @MainActor
    struct MemberLibraryHostTests {
        enum Origin: String, CaseIterable, CustomTestStringConvertible {
            case home, library

            var testDescription: String { rawValue }
        }

        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// The tab's stack with its members, as the shell wires it.
        private struct Host: View {
            let origin: Origin
            let members: MemberLibraries
            @Bindable var yours: LibraryNavigation
            @Binding var homePath: NavigationPath

            var body: some View {
                switch origin {
                case .home:
                    HomeRoot(path: $homePath).memberLibraries(members, path: $homePath)
                case .library:
                    LibraryRoot(navigation: yours).memberLibraries(members, path: $yours.path)
                }
            }
        }

        @Observable
        final class Paths {
            var home = NavigationPath()
        }

        @Test(arguments: Origin.allCases)
        func aMembersLibraryFillsTheWindowAndBackLeavesYoursAsItWas(_ origin: Origin) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let yours = LibraryNavigation(selection: .circle)
                let members = MemberLibraries()
                let paths = Paths()
                let homePath = Binding { paths.home } set: { paths.home = $0 }
                let path = origin == .home ? homePath : Binding { yours.path } set: { yours.path = $0 }
                let window = try SnapshotWindow.show(
                    Host(origin: origin, members: members, yours: yours, homePath: homePath).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1200))

                SnapshotFrames.frames = [:]
                members.open("mara", signedIn: true, on: path)
                try await Task.sleep(for: .milliseconds(1800))
                try save(window, name: "member-library-\(origin)-\(pose.name)")
                #expect(path.wrappedValue.count == 1, "\(pose.name): mara isn't one level of the stack")

                // The page's width: the Duo's bar takes the rest.
                let width = pose.size.width - pose.bar
                switch pose.name {
                case SnapshotWindow.closed.name:
                    // The root list, the page's whole width.
                    let list = try #require(SnapshotFrames.frames["library-sidebar"], "closed: no root list")
                    #expect(abs(list.minX) < 1 && list.width > width - 40, "closed: root list at \(list)")
                case SnapshotWindow.tall.name:
                    // The page, the menu away.
                    let identity = try #require(SnapshotFrames.frames["overview-identity"], "tall: no Overview")
                    #expect(identity.minX >= 0 && identity.maxX <= width, "tall: Overview at \(identity)")
                default:
                    // Their menu at the window's leading edge, not beside yours.
                    let sidebar = try #require(SnapshotFrames.frames["library-sidebar"], "wide: no menu")
                    #expect(sidebar.minX < 30, "wide: their menu at \(sidebar)")
                }

                path.wrappedValue.removeLast()
                try await Task.sleep(for: .milliseconds(800))
                #expect(members.isEmpty)
                #expect(yours.selection == .circle)
                #expect(yours.path.isEmpty)
                #expect(yours.visibility(in: LibrarySplitView.layout(for: pose.duoPose)) == (pose.name == "tall" ? .detailOnly : .all))
            }
        }

        /// Their Library starts where yours does, in every pose (one
        /// Library, one look; owner, 10 Dec): closed and held tall their
        /// identity, open wide their menu, at your Library's top and edge,
        /// from any stack.
        @Test(arguments: Origin.allCases)
        func theirLibraryLinesUpWithYours(_ origin: Origin) async throws {
            let poses = [(SnapshotWindow.closed, "overview-identity"), (SnapshotWindow.tall, "overview-identity"), (SnapshotWindow.wide, "library-sidebar")]
            for (pose, key) in poses {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let own = LibraryNavigation(selection: .overview)
                SnapshotFrames.frames = [:]
                let mine = try SnapshotWindow.show(LibraryRoot(navigation: own).environment(model), in: pose)
                try await Task.sleep(for: .milliseconds(1500))
                let yours = try #require(SnapshotFrames.frames[key], "\(pose.name): no \(key) of yours")
                mine.isHidden = true

                let members = MemberLibraries()
                let paths = Paths()
                let other = LibraryNavigation(selection: .circle)
                let homePath = Binding { paths.home } set: { paths.home = $0 }
                let path = origin == .home ? homePath : Binding { other.path } set: { other.path = $0 }
                let window = try SnapshotWindow.show(
                    Host(origin: origin, members: members, yours: other, homePath: homePath).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1200))
                SnapshotFrames.frames = [:]
                members.open("mara", at: .overview, signedIn: true, on: path)
                try await Task.sleep(for: .milliseconds(1800))
                let theirs = try #require(SnapshotFrames.frames[key], "\(pose.name): no \(key) of mara's")
                #expect(abs(theirs.minY - yours.minY) < 1, "\(pose.name): mara's \(key) at \(theirs.minY), yours at \(yours.minY)")
                #expect(abs(theirs.minX - yours.minX) < 1, "\(pose.name): mara's \(key) at x \(theirs.minX), yours at \(yours.minX)")
            }
        }

        /// Their page settles: once pushed it lays out a bounded number of
        /// times and then not at all, and a turn the same (a layout loop
        /// froze the Duo, 10 Dec).
        @Test func theirLibrarySettlesAfterAPushAndATurn() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let members = MemberLibraries()
            let paths = Paths()
            let path = Binding { paths.home } set: { paths.home = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .home, members: members, yours: LibraryNavigation(), homePath: path).environment(model),
                in: SnapshotWindow.tall
            )
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))

            LayoutProbe.counts = [:]
            members.open("mara", at: .overview, signedIn: true, on: path)
            try await Task.sleep(for: .milliseconds(1800))
            let pushed = LayoutProbe.counts[.memberBody] ?? 0
            #expect(pushed <= 16, "the push ran their page's body \(pushed) times")
            LayoutProbe.counts = [:]
            try await Task.sleep(for: .milliseconds(1000))
            #expect((LayoutProbe.counts[.memberBody] ?? 0) == 0, "their page kept laying out at rest")

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall] {
                LayoutProbe.counts = [:]
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(1200))
                let turned = LayoutProbe.counts[.memberBody] ?? 0
                #expect(turned <= 16, "\(pose.name): the turn ran their page's body \(turned) times")
                LayoutProbe.counts = [:]
                try await Task.sleep(for: .milliseconds(1000))
                #expect((LayoutProbe.counts[.memberBody] ?? 0) == 0, "\(pose.name): their page kept laying out at rest")
            }
        }

        /// Closed, a row of their root list pushes their page; a fold with it
        /// up puts it back into their Library beside their menu (one level),
        /// and closing again brings it over the root list, Back to the list.
        /// From your Library the split view collapses and expands around
        /// their levels as the fold rewrites them; your place stays.
        @Test(arguments: Origin.allCases)
        func aFoldMidMemberKeepsTheirPageAndTheStacksLevels(_ origin: Origin) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let homePath = Binding { paths.home } set: { paths.home = $0 }
            let path = origin == .home ? homePath : Binding { yours.path } set: { yours.path = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: origin, members: members, yours: yours, homePath: homePath).environment(model),
                in: SnapshotWindow.closed
            )
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))

            members.open("mara", signedIn: true, on: path)
            try await Task.sleep(for: .milliseconds(1200))
            let mara = try #require(members.entries.last)
            mara.navigation.select(.history)
            try await Task.sleep(for: .milliseconds(1200))
            #expect(path.wrappedValue.count == 2, "closed: History isn't pushed over the root list")

            let folds: [(SnapshotWindow.Pose, Int)] = [(SnapshotWindow.wide, 1), (SnapshotWindow.tall, 1), (SnapshotWindow.closed, 2), (SnapshotWindow.wide, 1)]
            for (pose, levels) in folds {
                SnapshotFrames.frames = [:]
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(1200))
                try save(window, name: "member-fold-\(origin)-\(pose.name)")
                #expect(path.wrappedValue.count == levels, "\(pose.name): \(path.wrappedValue.count) levels")
                #expect(mara.navigation.shown == .history, "\(pose.name): their page went")
                #expect(members.entries.count == 1)
                #expect(yours.selection == .circle, "\(pose.name): your place moved")
            }

            // Closed, Back from their page is their root list.
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(1200))
            path.wrappedValue.removeLast()
            try await Task.sleep(for: .milliseconds(800))
            #expect(path.wrappedValue.count == 1)
            #expect(mara.navigation.compactColumn == .sidebar)
            #expect(SnapshotFrames.isShown("library-sidebar", in: window.bounds), "Back didn't show their root list")
        }

        /// Open wide over your Library, your menu goes while theirs is there
        /// (read, never stored) and comes back with Back.
        @Test func openWideYourMenuMakesWayForTheirs() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let path = Binding { yours.path } set: { yours.path = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .library, members: members, yours: yours, homePath: Binding { paths.home } set: { paths.home = $0 })
                    .environment(model),
                in: SnapshotWindow.wide
            )
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))

            members.open("mara", signedIn: true, on: path)
            try await Task.sleep(for: .milliseconds(1500))
            let sidebars = SnapshotFrames.frames["library-sidebar"]
            #expect(sidebars.map { $0.minX < 30 } == true, "their menu at \(String(describing: sidebars))")
            #expect(yours.panelHiddenWide == false, "your panel's choice was written")

            path.wrappedValue.removeLast()
            try await Task.sleep(for: .milliseconds(1000))
            #expect(yours.visibility(in: .sideBySide) == .all)
        }

        /// From a series page (its circle's card): their Library is the
        /// level above it, and Back finds the series page where it was.
        @Test func fromASeriesPageBackReturnsToIt() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let members = MemberLibraries()
            let paths = Paths()
            paths.home.append(SeriesRoute(id: 153312, source: "test", zoom: false))
            let path = Binding { paths.home } set: { paths.home = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .home, members: members, yours: LibraryNavigation(), homePath: path).environment(model),
                in: SnapshotWindow.tall
            )
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))

            members.open("mara", signedIn: true, on: path)
            try await Task.sleep(for: .milliseconds(1500))
            #expect(path.wrappedValue.count == 2)
            #expect(members.entries.last?.depth == 1)

            path.wrappedValue.removeLast()
            try await Task.sleep(for: .milliseconds(1000))
            #expect(path.wrappedValue.count == 1, "Back left the series page")
            #expect(members.isEmpty)
        }

        /// Signed out, a member's Library is their year alone: the one
        /// profile page the web serves everyone (`/u/[username]/stats`).
        @Test func signedOutAMembersLibraryIsTheirYearAlone() async throws {
            let model = DemoServices.model(.signedOut)
            await model.refresh()
            let members = MemberLibraries()
            let paths = Paths()
            let path = Binding { paths.home } set: { paths.home = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .home, members: members, yours: LibraryNavigation(), homePath: path).environment(model),
                in: SnapshotWindow.tall
            )
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))

            SnapshotFrames.frames = [:]
            members.open("mara", signedIn: false, on: path)
            try await Task.sleep(for: .milliseconds(1800))
            try save(window, name: "member-library-signed-out-tall")

            #expect(members.entries.last?.navigation.selection == .year)
            #expect(LibraryDestination.menu(signedIn: false) == [.year])
            #expect(SnapshotFrames.frames["stats-glance"] != nil, "no year drawn")
            #expect(SnapshotFrames.frames["overview-identity"] == nil, "the Overview drawn signed out")
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try SnapshotWindow.draw(window).pngData()?.write(to: folder.appending(path: "\(name).png"))
        }
    }
}

private extension SnapshotWindow.Pose {
    var duoPose: Pose {
        switch name {
        case SnapshotWindow.closed.name: .closed
        case SnapshotWindow.tall.name: .tall
        default: .wide
        }
    }
}
