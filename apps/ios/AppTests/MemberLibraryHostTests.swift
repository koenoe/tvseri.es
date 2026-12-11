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
    /// closed), so it is one page in every pose, laid out as yours.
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
                await Self.settle()

                SnapshotFrames.frames = [:]
                members.open("mara", signedIn: true, on: path)
                // The page's width: the Duo's bar takes the rest.
                let width = pose.size.width - pose.bar
                #expect(await SnapshotWindow.frames(until: {
                    guard Self.overviewLoaded(members) else { return false }
                    if pose.name == SnapshotWindow.wide.name {
                        return SnapshotFrames.frames["library-sidebar"].map { $0.minX < 30 } == true
                    }
                    return SnapshotFrames.frames["library-page-top"].map { $0.minX >= 0 && $0.maxX <= width + 1 } == true
                }, limit: 600), "\(pose.name): mara's Library never drew in place")
                await Self.settle()
                try save(window, name: "member-library-\(origin)-\(pose.name)")
                #expect(path.wrappedValue.count == 1, "\(pose.name): mara isn't one level of the stack")

                switch pose.name {
                case SnapshotWindow.closed.name:
                    // Their Overview, the page's whole width (no root list).
                    let identity = try #require(SnapshotFrames.frames["library-page-top"], "closed: no Overview")
                    #expect(identity.minX >= 0 && identity.maxX <= width, "closed: Overview at \(identity)")
                case SnapshotWindow.tall.name:
                    // The page, the menu away.
                    let identity = try #require(SnapshotFrames.frames["library-page-top"], "tall: no Overview")
                    #expect(identity.minX >= 0 && identity.maxX <= width, "tall: Overview at \(identity)")
                default:
                    // Their menu at the window's leading edge, not beside yours.
                    let sidebar = try #require(SnapshotFrames.frames["library-sidebar"], "wide: no menu")
                    #expect(sidebar.minX < 30, "wide: their menu at \(sidebar)")
                }

                path.wrappedValue.removeLast()
                // Open wide your sidebar is back beside the page; held tall and
                // closed the page shows alone.
                let visibility: NavigationSplitViewVisibility = pose.name == SnapshotWindow.wide.name ? .all : .detailOnly
                #expect(await SnapshotWindow.frames(until: {
                    members.isEmpty && yours.visibility(in: LibrarySplitView.layout(for: pose.duoPose)) == visibility
                }, limit: 600), "\(pose.name): Back never left mara")
                await Self.settle()
                #expect(members.isEmpty)
                #expect(yours.selection == .circle)
                #expect(yours.path.isEmpty)
                #expect(yours.visibility(in: LibrarySplitView.layout(for: pose.duoPose)) == visibility)
            }
        }

        /// Their Library starts where yours does, in every pose (one
        /// Library, one look; owner, 10 Dec): closed and held tall their
        /// identity, open wide their menu, at your Library's top and edge,
        /// from any stack.
        @Test(arguments: Origin.allCases)
        func theirLibraryLinesUpWithYours(_ origin: Origin) async throws {
            let poses = [(SnapshotWindow.closed, "library-page-top"), (SnapshotWindow.tall, "library-page-top"), (SnapshotWindow.wide, "library-sidebar")]
            for (pose, key) in poses {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let own = LibraryNavigation(selection: .overview)
                SnapshotFrames.frames = [:]
                let mine = try SnapshotWindow.show(LibraryRoot(navigation: own).environment(model), in: pose)
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames[key] != nil }, limit: 600), "\(pose.name): your \(key) never drew")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames[key] })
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
                await Self.settle()
                SnapshotFrames.frames = [:]
                members.open("mara", at: .overview, signedIn: true, on: path)
                #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) && SnapshotFrames.frames[key] != nil }, limit: 600), "\(pose.name): mara's \(key) never drew")
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames[key] })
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
            await Self.settle()

            LayoutProbe.counts = [:]
            members.open("mara", at: .overview, signedIn: true, on: path)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) && LayoutProbe.counts[.memberBody] != nil }, limit: 600), "their page never drew")
            await SnapshotWindow.frames(untilStill: { LayoutProbe.counts[.memberBody] })
            let pushed = LayoutProbe.counts[.memberBody] ?? 0
            #expect(pushed <= 16, "the push ran their page's body \(pushed) times")
            LayoutProbe.counts = [:]
            await Self.rest()
            #expect((LayoutProbe.counts[.memberBody] ?? 0) == 0, "their page kept laying out at rest")

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall] {
                LayoutProbe.counts = [:]
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                await SnapshotWindow.frames(until: { LayoutProbe.counts[.memberBody] != nil }, limit: 120)
                await SnapshotWindow.frames(untilStill: { LayoutProbe.counts[.memberBody] })
                let turned = LayoutProbe.counts[.memberBody] ?? 0
                #expect(turned <= 16, "\(pose.name): the turn ran their page's body \(turned) times")
                LayoutProbe.counts = [:]
                await Self.rest()
                #expect((LayoutProbe.counts[.memberBody] ?? 0) == 0, "\(pose.name): their page kept laying out at rest")
            }
        }

        /// A fold mid-member keeps their page and their one level: their
        /// Library takes the pose's form in place, as yours does, from Home
        /// or from your Library (whose split view the fold rebuilds around
        /// the stack); your place stays, and Back leaves them.
        @Test(arguments: Origin.allCases)
        func aFoldMidMemberKeepsTheirPageAndTheirLevel(_ origin: Origin) async throws {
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
            await Self.settle()

            members.open("mara", signedIn: true, on: path)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) }, limit: 600), "mara's Overview never landed")
            await Self.settle()
            let mara = try #require(members.entries.last)
            mara.navigation.select(.history)
            #expect(await SnapshotWindow.frames(until: { mara.navigation.shown == .history && mara.presenter.session.history != nil }, limit: 600), "mara's History never landed")
            await Self.settle()

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed, SnapshotWindow.wide] {
                LayoutProbe.counts = [:]
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                // The fold re-forms their page: once it has, until its frames stop moving.
                await SnapshotWindow.frames(until: { LayoutProbe.counts[.memberBody] != nil }, limit: 120)
                await Self.settle()
                try save(window, name: "member-fold-\(origin)-\(pose.name)")
                #expect(path.wrappedValue.count == 1, "\(pose.name): \(path.wrappedValue.count) levels")
                #expect(mara.navigation.shown == .history, "\(pose.name): their page went")
                #expect(members.entries.count == 1)
                #expect(yours.selection == .circle, "\(pose.name): your place moved")
            }

            path.wrappedValue.removeLast()
            await SnapshotWindow.frames(until: { members.isEmpty }, limit: 600)
            await Self.settle()
            #expect(members.isEmpty)
            #expect(yours.selection == .circle)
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
            await Self.settle()

            members.open("mara", signedIn: true, on: path)
            #expect(await SnapshotWindow.frames(until: {
                Self.overviewLoaded(members) && SnapshotFrames.frames["library-sidebar"].map { $0.minX < 30 } == true
            }, limit: 600), "mara's menu never drew")
            await Self.settle()
            let sidebars = SnapshotFrames.frames["library-sidebar"]
            #expect(sidebars.map { $0.minX < 30 } == true, "their menu at \(String(describing: sidebars))")
            #expect(yours.panelHiddenWide == false, "your panel's choice was written")

            path.wrappedValue.removeLast()
            await SnapshotWindow.frames(until: { members.isEmpty && yours.visibility(in: .sideBySide) == .all }, limit: 600)
            await Self.settle()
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
            await Self.settle()

            members.open("mara", signedIn: true, on: path)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) }, limit: 600), "mara's Overview never landed")
            await Self.settle()
            #expect(path.wrappedValue.count == 2)
            #expect(members.entries.last?.depth == 1)

            path.wrappedValue.removeLast()
            await SnapshotWindow.frames(until: { members.isEmpty }, limit: 600)
            await Self.settle()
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
            await Self.settle()

            SnapshotFrames.frames = [:]
            members.open("mara", signedIn: false, on: path)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["stats-glance"] != nil }, limit: 600), "no year drawn")
            await Self.settle()
            try save(window, name: "member-library-signed-out-tall")

            #expect(members.entries.last?.navigation.selection == .year)
            #expect(LibraryDestination.menu(signedIn: false) == [.year])
            #expect(SnapshotFrames.frames["stats-glance"] != nil, "no year drawn")
            #expect(SnapshotFrames.frames["overview-main"] == nil, "the Overview drawn signed out")
        }

        /// A second of frames, whatever the display's rate: a page at rest
        /// lays out in none of them.
        private static func rest() async {
            let end = ContinuousClock.now + .seconds(1)
            while ContinuousClock.now < end {
                await SnapshotWindow.frames(1)
            }
        }

        /// Until the recorded frames stop moving (a show, push or fold done).
        private static func settle() async {
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames })
        }

        /// The top member's Overview answer has landed.
        private static func overviewLoaded(_ members: MemberLibraries) -> Bool {
            members.entries.last?.presenter.session.overview != nil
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
