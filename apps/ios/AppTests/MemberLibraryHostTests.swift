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
                // From Home your Library was never on screen to take the pose,
                // so there its place is the viewer's choices alone, untouched.
                let beside = pose.name == SnapshotWindow.wide.name
                let asItWas = {
                    !yours.panelHiddenWide && !yours.isMenuOverPage && (origin == .home || yours.menuShown == beside)
                }
                #expect(await SnapshotWindow.frames(until: { members.isEmpty && asItWas() }, limit: 600), "\(pose.name): Back never left mara")
                await Self.settle()
                #expect(members.isEmpty)
                #expect(yours.selection == .circle)
                #expect(yours.path.isEmpty)
                #expect(asItWas(), "\(pose.name): your menu shown \(yours.menuShown), hidden wide \(yours.panelHiddenWide)")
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

        /// A fold mid-member keeps their page and its levels: picked closed,
        /// their page is a level over their landing (Back finds the landing
        /// first), and a fold restructures nothing; their Library takes the
        /// pose's form in place, as yours does, from Home or from your
        /// Library (whose split view the fold rebuilds around the stack);
        /// your place stays, and Back, Back leaves them.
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
            let landing = try #require(members.entries.last)
            landing.navigation.select(.history)
            #expect(await SnapshotWindow.frames(until: { members.entries.last?.navigation.shown == .history && landing.presenter.session.history != nil }, limit: 600), "mara's History never landed")
            let mara = try #require(members.entries.last)
            await Self.settle()

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed, SnapshotWindow.wide] {
                LayoutProbe.counts = [:]
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                // The fold re-forms their page: once it has, until its frames stop moving.
                await SnapshotWindow.frames(until: { LayoutProbe.counts[.memberBody] != nil }, limit: 120)
                await Self.settle()
                try save(window, name: "member-fold-\(origin)-\(pose.name)")
                #expect(path.wrappedValue.count == 2, "\(pose.name): \(path.wrappedValue.count) levels")
                #expect(mara.navigation.shown == .history, "\(pose.name): their page went")
                #expect(landing.navigation.shown == .overview, "\(pose.name): their landing went")
                #expect(members.entries.count == 2)
                #expect(yours.selection == .circle, "\(pose.name): your place moved")
            }

            path.wrappedValue.removeLast()
            await SnapshotWindow.frames(until: { members.entries.count == 1 }, limit: 600)
            await Self.settle()
            #expect(members.entries.last === landing, "Back didn't find their landing")
            path.wrappedValue.removeLast()
            await SnapshotWindow.frames(until: { members.isEmpty }, limit: 600)
            await Self.settle()
            #expect(members.isEmpty)
            #expect(yours.selection == .circle)
        }

        /// Open wide over your Library, their sidebar is beside their page
        /// and yours is covered with your page, on every frame once the push
        /// lands; a series pushed from theirs has no sidebar; Back brings
        /// their sidebar back at once, beside the same page (owner, 11 Dec).
        @Test func openWideTheirSidebarCoversYoursAndComesBackWithBack() async throws {
            AccessibilityTree.enable()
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
            #expect(Self.yourSidebarShown(in: window), "no sidebar of yours at the start")

            members.open("mara", signedIn: true, on: path)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) && Self.theirSidebarShown(in: window) && !Self.yourSidebarShown(in: window) }, limit: 600), "mara's sidebar never took the window: \(Self.landingLabels(in: window))")
            var misses: [String] = []
            for frame in 0..<60 {
                if !Self.theirSidebarShown(in: window) || Self.yourSidebarShown(in: window) {
                    misses.append("frame \(frame): \(Self.landingLabels(in: window))")
                }
                await SnapshotWindow.frames(1)
            }
            #expect(misses.isEmpty, "with mara pushed: \(misses.prefix(4).joined(separator: "; "))")
            try save(window, name: "wide-member-pushed")
            let theirs = Self.landingFrames(in: window)

            yours.path.append(SeriesRoute(id: 153312, source: "library", zoom: false))
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["hero"] != nil && Self.landingFrames(in: window).isEmpty }, limit: 600), "a sidebar over the series: \(Self.landingLabels(in: window))")
            try save(window, name: "wide-member-series")

            Self.popTop(in: window)
            var back: [Int] = []
            for frame in 0..<45 {
                await SnapshotWindow.frames(1)
                if !Self.theirSidebarShown(in: window) { back.append(frame) }
                if Self.yourSidebarShown(in: window) { misses.append("pop \(frame): your sidebar") }
            }
            #expect(back.isEmpty, "their sidebar off screen on frames \(back) of the pop")
            #expect(misses.isEmpty, "\(misses.prefix(4).joined(separator: "; "))")
            #expect(Self.landingFrames(in: window) == theirs, "their sidebar at \(Self.landingFrames(in: window)), before \(theirs)")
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
        enum WideRoute: String, CaseIterable, CustomTestStringConvertible {
            /// Open wide from the start, then the push.
            case direct
            /// The sidebar closed and opened again first.
            case toggled
            /// Pushed held tall, then opened wide over it.
            case turned

            var testDescription: String { rawValue }
        }

        /// Open wide, one Library sidebar on screen at a time (owner, 11 Dec:
        /// a member opened from your Circle showed their sidebar beside
        /// yours, the page a strip). Their sidebar takes yours's place, so
        /// their page has the width yours has beside your sidebar, held
        /// frame after frame; Back brings yours back exactly where it was.
        @Test(arguments: WideRoute.allCases)
        func openWideAMembersLibraryShowsOneSidebar(_ route: WideRoute) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()

            // Your Watching beside your sidebar: the frame theirs must match.
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let mine = try SnapshotWindow.show(LibraryRoot(navigation: LibraryNavigation(selection: .watching)).environment(model), in: SnapshotWindow.wide)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-tiles"] != nil }, limit: 600), "your grid never drew")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-tiles"] })
            let expected = try #require(SnapshotFrames.frames["library-tiles"])
            mine.isHidden = true

            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let homePath = Binding { paths.home } set: { paths.home = $0 }
            let path = Binding { yours.path } set: { yours.path = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .library, members: members, yours: yours, homePath: homePath).environment(model),
                in: route == .turned ? SnapshotWindow.tall : SnapshotWindow.wide
            )
            defer { window.isHidden = true }
            await Self.settle()
            if route == .turned {
                members.open("mara", at: .watching, signedIn: true, on: path)
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-tiles"] != nil }, limit: 600), "turned: mara's grid never drew held tall")
                await Self.settle()
                window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
                await Self.settle()
            }
            if route == .toggled {
                yours.toggleMenu()
                await SnapshotWindow.frames(60)
                yours.toggleMenu()
                await SnapshotWindow.frames(60)
            }
            let before = Self.landingFrames(in: window)
            if route != .turned {
                #expect(Self.sidebars(in: window) == 1, "\(route): \(Self.sidebars(in: window)) sidebars before the push")
                members.open("mara", at: .watching, signedIn: true, on: path)
            }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["library-tiles"] != nil }, limit: 600), "\(route): mara's grid never drew")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["library-tiles"] })
            await Self.settle()
            try save(window, name: "one-sidebar-\(route)-pushed")
            var misses: [String] = []
            for frame in 0..<120 {
                let count = Self.sidebars(in: window)
                if count != 1 { misses.append("frame \(frame): \(count) sidebars \(Self.landingFrames(in: window))") }
                // Turned, the window keeps the tall pose's bar room: the count only.
                if route != .turned, let tiles = SnapshotFrames.frames["library-tiles"], abs(tiles.minX - expected.minX) > 1 || abs(tiles.width - expected.width) > 1 {
                    misses.append("frame \(frame): their grid at \(tiles), yours beside your sidebar at \(expected)")
                }
                if misses.count > 3 { break }
                await SnapshotWindow.frames(1)
            }
            #expect(misses.isEmpty, "\(route): \(misses.joined(separator: "; "))")

            guard route != .turned else { return }
            path.wrappedValue.removeLast()
            #expect(await SnapshotWindow.frames(until: { members.isEmpty && Self.landingFrames(in: window) == before }, limit: 600), "\(route): Back left \(Self.landingFrames(in: window)), before the push \(before)")
            await Self.settle()
            #expect(yours.selection == .circle && yours.path.isEmpty && !yours.panelHiddenWide)
            #expect(Self.landingFrames(in: window) == before, "\(route): your sidebar at \(Self.landingFrames(in: window)), before \(before)")
        }

        /// Open wide, whatever is pushed in the Library takes the full width
        /// at any depth, and Back peels one level at a time (owner, 11 Dec: a
        /// series opened from a member's Library sat beside your sidebar).
        /// Your Circle in the app's shell, a member from its row, a series
        /// from their Library, Back, Back: your sidebar only at the root,
        /// theirs only on their Library, none on the series.
        @Test func openWideTheStackPeelsOneLevelAtATime() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let route = SeriesRoute(id: 153312, source: "library", zoom: false)

            // The series as Home's stack shows it open wide: the frame to match.
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let home = Paths()
            let plain = try SnapshotWindow.show(
                NavigationStack(path: Bindable(home).home) {
                    Color.clear.seriesNavigation().landingNavigation(path: Bindable(home).home)
                }
                .environment(model),
                in: SnapshotWindow.wide
            )
            home.home.append(route)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["hero"] != nil }, limit: 400), "no series from a plain stack")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["hero"] })
            let hero = try #require(SnapshotFrames.frames["hero"])
            plain.isHidden = true

            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .circle)
            let window = try SnapshotWindow.show(ShellView(initialTab: .library, library: navigation).environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0.hasPrefix("@mara") } != nil }, limit: 600), "no mara row in your Circle")
            await Self.settle()
            let root = Self.landingFrames(in: window)
            var misses: [String] = []
            func check(_ step: String, yours: Bool, landings: Int) async {
                await Self.settle()
                for frame in 0..<60 {
                    let shown = Self.yourSidebarShown(in: window)
                    let count = Self.sidebars(in: window)
                    if shown != yours || count != landings {
                        misses.append("\(step), frame \(frame): your sidebar \(shown ? "shown" : "away"), \(count) menus \(Self.landingFrames(in: window))")
                        return
                    }
                    await SnapshotWindow.frames(1)
                }
            }
            await check("your Circle", yours: true, landings: 1)

            let row = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("@mara") })
            row.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { navigation.path.count == 1 }, limit: 300), "the row pushed nothing")
            await check("mara's Library", yours: false, landings: 1)
            try save(window, name: "walk-1-member")

            SnapshotFrames.frames["hero"] = nil
            navigation.path.append(route)
            let full = { SnapshotFrames.frames["hero"].map { abs($0.minX - hero.minX) < 1 && abs($0.width - hero.width) < 1 } == true }
            #expect(await SnapshotWindow.frames(until: full, limit: 400), "the series at \(String(describing: SnapshotFrames.frames["hero"])), from Home's stack at \(hero)")
            await check("the series over mara's", yours: false, landings: 0)
            try save(window, name: "walk-2-series")

            navigation.path.removeLast()
            await check("Back to mara's", yours: false, landings: 1)
            try save(window, name: "walk-3-back-member")

            navigation.path.removeLast()
            await check("Back to yours", yours: true, landings: 1)
            #expect(Self.landingFrames(in: window) == root, "your sidebar at \(Self.landingFrames(in: window)), before \(root)")
            #expect(navigation.shown == .circle)
            try save(window, name: "walk-4-back-yours")
            #expect(misses.isEmpty, "\(misses.joined(separator: "; "))")
        }

        enum Race: String, CaseIterable, CustomTestStringConvertible {
            /// The push in the same frame the sidebar starts sliding back in.
            case pushMidShow
            /// The push in the frame the window unfolds from held tall.
            case pushMidUnfold
            /// The push, then the sidebar shown again before it has gone.
            case showMidPush
            /// Pushed, then popped straight away, mid push.
            case popMidPush

            var testDescription: String { rawValue }
        }

        /// Open wide, a column change that lands mid transition still ends
        /// with one sidebar (owner, 11 Dec, on the Duo: yours stayed beside
        /// a member's Library). Animated pushes, as a tap's; the split view's
        /// own column and display mode are read every frame for a second
        /// once the transitions are done.
        @Test(arguments: Race.allCases)
        func openWideAColumnChangeMidTransitionStillEndsRight(_ race: Race) async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let homePath = Binding { paths.home } set: { paths.home = $0 }
            let path = Binding { yours.path } set: { yours.path = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .library, members: members, yours: yours, homePath: homePath).environment(model),
                in: race == .pushMidUnfold ? SnapshotWindow.tall : SnapshotWindow.wide
            )
            defer { window.isHidden = true }
            await Self.settle()

            switch race {
            case .pushMidShow:
                yours.toggleMenu()
                await Self.settle()
                yours.toggleMenu()
                members.open("mara", signedIn: true, on: path)
            case .pushMidUnfold:
                window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
                members.open("mara", signedIn: true, on: path)
            case .showMidPush:
                yours.toggleMenu()
                await Self.settle()
                members.open("mara", signedIn: true, on: path)
                await SnapshotWindow.frames(2)
                yours.toggleMenu()
            case .popMidPush:
                members.open("mara", signedIn: true, on: path)
                await SnapshotWindow.frames(3)
                path.wrappedValue.removeLast()
            }
            await SnapshotWindow.frames(90)
            let pushed = !path.wrappedValue.isEmpty
            var misses: [String] = []
            for frame in 0..<60 {
                let shown = Self.yourSidebarShown(in: window)
                let expected = !pushed && !yours.panelHiddenWide
                if shown != expected {
                    misses.append("frame \(frame): your sidebar \(shown ? "shown" : "away") with \(pushed ? "mara pushed" : "nothing pushed"), \(Self.landingLabels(in: window))")
                    break
                }
                await SnapshotWindow.frames(1)
            }
            try save(window, name: "race-\(race)")
            #expect(misses.isEmpty, "\(race): \(misses.joined(separator: "; "))")
            #expect(Self.sidebars(in: window) <= 1, "\(race): \(Self.landingLabels(in: window))")
        }

        /// Closed and held tall, a page of theirs is its own level over
        /// their landing (owner, 11 Dec: closed, Watchlist › then Back left
        /// @edw1n's Library for Search): the system's pop finds their
        /// landing, still in their Library, and a second pop leaves it.
        @Test func backFromTheirPageFindsTheirLandingFirst() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                try await backFromTheirPage(in: pose)
            }
        }

        private func backFromTheirPage(in pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let homePath = Binding { paths.home } set: { paths.home = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .home, members: members, yours: yours, homePath: homePath).environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            await Self.settle()
            members.open("mara", signedIn: true, on: homePath)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) && SnapshotFrames.frames["overview-main"] != nil }, limit: 600), "\(pose.name): their landing never drew")
            await Self.settle()
            let landing = try #require(members.entries.last)
            let controllers = Self.stackCount(in: window)

            // The landing head's link (Watchlist ›), as the page calls it.
            landing.navigation.select(.watchlist)
            #expect(await SnapshotWindow.frames(until: { Self.stackCount(in: window) == controllers + 1 }, limit: 300), "\(pose.name): Watchlist wasn't a level of its own: \(Self.stackCount(in: window)) controllers, \(controllers) before")
            await Self.settle()
            #expect(paths.home.count == 2)
            #expect(members.entries.last?.isPage == true && members.entries.last?.navigation.shown == .watchlist)
            #expect(landing.navigation.shown == .overview, "\(pose.name): their landing switched to \(landing.navigation.shown) under the page")

            Self.popTop(in: window)
            #expect(await SnapshotWindow.frames(until: { paths.home.count == 1 }, limit: 300), "\(pose.name): Back didn't pop the page")
            await Self.settle()
            #expect(members.entries.count == 1 && members.entries.last === landing, "\(pose.name): Back left their Library")
            #expect(landing.navigation.shown == .overview)
            #expect(SnapshotFrames.isShown("overview-main", in: window.bounds), "\(pose.name): their landing isn't on screen")

            Self.popTop(in: window)
            #expect(await SnapshotWindow.frames(until: { paths.home.isEmpty && members.isEmpty }, limit: 300), "\(pose.name): a second Back didn't leave their Library")
            await Self.finishTransitions(in: window)
        }

        /// Open wide with their sidebar beside the page, the sidebar is the
        /// navigation, as on yours: Watchlist switches in place, the sidebar
        /// holds still, and Back leaves their Library.
        @Test func openWideTheirSidebarSwitchesInPlace() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let homePath = Binding { paths.home } set: { paths.home = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .home, members: members, yours: yours, homePath: homePath).environment(model),
                in: SnapshotWindow.wide
            )
            defer { window.isHidden = true }
            await Self.settle()
            members.open("mara", signedIn: true, on: homePath)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) && Self.sidebars(in: window) == 1 }, limit: 600), "their sidebar never drew")
            await Self.settle()
            let sidebar = Self.landingFrames(in: window)
            let landing = try #require(members.entries.last)

            landing.navigation.select(.watchlist)
            for frame in 0..<45 {
                if Self.landingFrames(in: window) != sidebar {
                    Issue.record("frame \(frame): their sidebar at \(Self.landingFrames(in: window)), before \(sidebar)")
                    break
                }
                await SnapshotWindow.frames(1)
            }
            #expect(paths.home.count == 1 && landing.navigation.shown == .watchlist, "Watchlist didn't switch in place: \(paths.home.count) levels")

            Self.popTop(in: window)
            #expect(await SnapshotWindow.frames(until: { paths.home.isEmpty && members.isEmpty }, limit: 300), "Back didn't leave their Library")
            await Self.finishTransitions(in: window)
        }

        /// A fold keeps the stack as it is: their page pushed closed, then
        /// unfolded, shows full width with one sidebar, never yours too.
        @Test func unfoldingOverTheirPageKeepsOneSidebar() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let yours = LibraryNavigation(selection: .circle)
            let members = MemberLibraries()
            let paths = Paths()
            let homePath = Binding { paths.home } set: { paths.home = $0 }
            let path = Binding { yours.path } set: { yours.path = $0 }
            let window = try SnapshotWindow.show(
                Host(origin: .library, members: members, yours: yours, homePath: homePath).environment(model),
                in: SnapshotWindow.tall
            )
            defer { window.isHidden = true }
            await Self.settle()
            members.open("mara", signedIn: true, on: path)
            #expect(await SnapshotWindow.frames(until: { Self.overviewLoaded(members) }, limit: 600), "their landing never loaded")
            await Self.settle()
            try #require(members.entries.last).navigation.select(.watchlist)
            #expect(await SnapshotWindow.frames(until: { yours.path.count == 2 }, limit: 300), "Watchlist wasn't a level of its own")
            await Self.settle()

            window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
            await SnapshotWindow.frames(90)
            #expect(yours.path.count == 2, "the fold restructured the stack: \(yours.path.count) levels")
            var misses: [String] = []
            for frame in 0..<60 {
                let shown = Self.yourSidebarShown(in: window)
                let count = Self.sidebars(in: window)
                if shown || count != 1 {
                    misses.append("frame \(frame): your sidebar \(shown ? "shown" : "away"), \(count) menus, \(Self.landingLabels(in: window))")
                    break
                }
                await SnapshotWindow.frames(1)
            }
            try save(window, name: "member-page-unfolded")
            #expect(misses.isEmpty, "\(misses.joined(separator: "; "))")
        }

        /// The view controllers on the deepest navigation stack shown.
        private static func stackCount(in window: UIWindow) -> Int {
            topStack(in: window)?.viewControllers.count ?? 0
        }

        /// The system's Back: the deepest navigation stack pops, animated.
        /// The system's Back on the top stack. It returns as the pop starts,
        /// so a frame-by-frame check sees the whole transition; a test that
        /// ends there must `finishTransitions` before it hides the window.
        private static func popTop(in window: UIWindow) {
            topStack(in: window)?.popViewController(animated: true)
        }

        /// Waits for the window's navigation transitions to end. Hidden
        /// mid-pop, a window left UIKit's keyboard handling waiting on a
        /// transition that never finished: for the rest of the run SwiftUI's
        /// keyboard safe area stayed empty and Search's card sat under the
        /// keyboard (`SearchNoJumpTests`, after this suite only, 12 Dec).
        private static func finishTransitions(in window: UIWindow) async {
            await SnapshotWindow.frames(until: { topStack(in: window)?.transitionCoordinator == nil }, limit: 120)
            await SnapshotWindow.frames(2)
        }

        private static func topStack(in window: UIWindow) -> UINavigationController? {
            var best: UINavigationController?
            var controllers = window.rootViewController.map { [$0] } ?? []
            while let next = controllers.popLast() {
                if let nav = next as? UINavigationController, nav.viewIfLoaded?.window != nil,
                   nav.viewControllers.count > (best?.viewControllers.count ?? 0) {
                    best = nav
                }
                controllers.append(contentsOf: next.children)
                if let presented = next.presentedViewController { controllers.append(presented) }
            }
            return best
        }

        /// Your sidebar on screen: a menu headed by your identity, not mara's.
        private static func yourSidebarShown(in window: UIWindow) -> Bool {
            landingLabels(in: window).contains { !$0.localizedCaseInsensitiveContains("mara") }
        }

        /// Mara's sidebar on screen.
        private static func theirSidebarShown(in window: UIWindow) -> Bool {
            landingLabels(in: window).contains { $0.localizedCaseInsensitiveContains("mara") }
        }

        /// The labels of the menus' identities on screen.
        static func landingLabels(in window: UIWindow) -> [String] {
            AccessibilityTree.elements(in: window) { _ in true }
                .filter { Self.identifier(of: $0) == "library-landing" }
                .filter { element in
                    let frame = AccessibilityTree.frame(of: element, in: window)
                    return frame.width > 1 && frame.intersects(window.bounds.insetBy(dx: 1, dy: 1))
                }
                .compactMap { $0.accessibilityLabel }
        }

        /// The menus' identities on screen: one per Library sidebar drawn.
        static func landingFrames(in window: UIWindow) -> [CGRect] {
            AccessibilityTree.elements(in: window) { _ in true }
                .filter { Self.identifier(of: $0) == "library-landing" }
                .map { AccessibilityTree.frame(of: $0, in: window) }
                .filter { $0.width > 1 && $0.intersects(window.bounds.insetBy(dx: 1, dy: 1)) }
                // The walk meets an element through its view and its container.
                .reduce(into: [CGRect]()) { found, frame in if !found.contains(frame) { found.append(frame) } }
        }

        private static func sidebars(in window: UIWindow) -> Int { landingFrames(in: window).count }

        /// SwiftUI's elements answer the identifier without declaring the protocol.
        static func identifier(of element: NSObject) -> String? {
            let getter = #selector(getter: UIAccessibilityIdentification.accessibilityIdentifier)
            guard element.responds(to: getter) else { return nil }
            return element.perform(getter)?.takeUnretainedValue() as? String
        }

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

extension SnapshotWindow.Pose {
    /// The app's pose for this window, for the layout it adopts.
    var duoPose: Pose {
        switch name {
        case SnapshotWindow.closed.name: .closed
        case SnapshotWindow.tall.name: .tall
        default: .wide
        }
    }
}
