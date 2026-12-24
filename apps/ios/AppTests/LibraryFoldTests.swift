import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Folding or unfolding hands the main thread back at once: the
    /// Library's split view changes form (collapsed, slide over, side by
    /// side) in one layout pass, and nothing laid out sends the layout round
    /// again (10 Dec, on the Duo: a fold on Overview froze the app until the
    /// watchdog killed it). A main thread silent for 8 s stops the run with
    /// the case's name, as the device's watchdog would.
    @MainActor
    struct LibraryFoldTests {
        enum Page: String, CaseIterable, CustomTestStringConvertible {
            case overview, calendar, history, year, watching

            var testDescription: String { rawValue }

            var destination: LibraryDestination {
                switch self {
                case .overview: .overview
                case .calendar: .calendar
                case .history: .history
                case .year: .year
                case .watching: .watching
                }
            }

            /// The page's answer is in.
            @MainActor
            func landed(_ session: ProfileSession) -> Bool {
                switch self {
                case .overview: session.overview != nil
                case .calendar: session.calendar != nil
                case .history: session.history != nil
                case .year: session.stats != nil
                case .watching: session.library != nil
                }
            }
        }

        /// The device's two folds: from the outer display and back, and
        /// held tall opening wide and back.
        static let paths: [[SnapshotWindow.Pose]] = [
            [SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.closed],
            [SnapshotWindow.tall, SnapshotWindow.wide, SnapshotWindow.tall],
        ]

        /// A fold's layout measures 120–450 ms on the simulator's debug build;
        /// the bound leaves room for a loaded machine and catches a layout
        /// that goes round, which the device's watchdog kills at 10 s.
        static let budget = Duration.seconds(1)

        /// The window resized between poses and laid out at once.
        @Test(arguments: Page.allCases)
        func aFoldHandsTheMainThreadBack(_ page: Page) async throws {
            for path in Self.paths {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let root = ShellView(initialTab: .library, initialLibrary: page.destination).environment(model)
                let window = try SnapshotWindow.show(root, in: path[0])
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { page.landed(model.ownerProfile) }, limit: 600), "\(page): its answer never landed")
                await SnapshotWindow.settle()

                for (from, to) in zip(path, path.dropFirst()) {
                    let label = "\(page) \(from.name)→\(to.name)"
                    LayoutProbe.counts = [:]
                    let watch = MainThreadWatch(label)
                    let clock = ContinuousClock()
                    let start = clock.now
                    window.frame = CGRect(origin: .zero, size: to.size)
                    window.layoutIfNeeded()
                    let sync = start.duration(to: clock.now)
                    try await Task.sleep(for: .seconds(1))
                    let stall = watch.stop()
                    print("FOLD \(label): layout \(sync.ms) ms, longest stall \(stall.ms) ms, \(Self.counts)")
                    #expect(sync < Self.budget, "\(label): the fold's layout held the main thread \(sync.ms) ms")
                    #expect(stall < Self.budget, "\(label): the main thread stalled \(stall.ms) ms")
                    Self.expectBoundedWork(label)
                }
            }
        }

        /// Overview in each state the doc's identity table names, folded
        /// both ways: the sidebar closed open wide, the menu slid over the
        /// page held tall, and a series pushed over it.
        enum State: String, CaseIterable, CustomTestStringConvertible {
            case menu, panelHidden, menuOverPage, seriesPushed

            var testDescription: String { rawValue }
        }

        @Test(arguments: State.allCases)
        func overviewFoldsInEachState(_ state: State) async throws {
            for path in Self.paths {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: .overview)
                let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: path[0])
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { model.ownerProfile.overview != nil }, limit: 600), "Overview never landed")
                await SnapshotWindow.settle()
                switch state {
                case .menu: break
                case .panelHidden: navigation.toggleMenu()
                case .menuOverPage: navigation.isMenuOverPage = true
                case .seriesPushed: navigation.path.append(SeriesRoute(id: DemoRecordedSeries.stickID, source: "test", hasAired: true, zoom: false))
                }
                await SnapshotWindow.settle()

                for (from, to) in zip(path, path.dropFirst()) {
                    let label = "overview \(state) \(from.name)→\(to.name)"
                    LayoutProbe.counts = [:]
                    let watch = MainThreadWatch(label)
                    let clock = ContinuousClock()
                    let start = clock.now
                    window.frame = CGRect(origin: .zero, size: to.size)
                    window.layoutIfNeeded()
                    let sync = start.duration(to: clock.now)
                    try await Task.sleep(for: .seconds(1))
                    let stall = watch.stop()
                    print("FOLD \(label): layout \(sync.ms) ms, longest stall \(stall.ms) ms, \(Self.counts)")
                    #expect(sync < Self.budget, "\(label): the fold's layout held the main thread \(sync.ms) ms")
                    #expect(stall < Self.budget, "\(label): the main thread stalled \(stall.ms) ms")
                    Self.expectBoundedWork(label)
                }
            }
        }

        /// The static menu, the months sheet and the landing settle (owner,
        /// 10 Dec, 120 Hz): opening the sheet, toggling the menu, pushing a
        /// series over a page and going to the landing from the identity
        /// re-run the split view and the menu a bounded number of times.
        @Test func theSheetThePushAndTheLandingSettle() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let navigation = LibraryNavigation(selection: .calendar)
                let presenter = ProfilePresenter(session: model.ownerProfile)
                let window = try SnapshotWindow.show(OwnerLibrary(navigation: navigation, presenter: presenter).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { model.ownerProfile.calendar != nil }, limit: 400))
                await SnapshotWindow.settle()

                for step in ["months sheet", "sheet closed", "menu toggled", "menu toggled back", "series pushed", "landing"] {
                    let label = "\(pose.name) \(step)"
                    LayoutProbe.counts = [:]
                    let watch = MainThreadWatch(label)
                    switch step {
                    case "months sheet": presenter.open(.filter(.calendarMonths))
                    case "sheet closed": presenter.presentation.close()
                    case "menu toggled", "menu toggled back": navigation.toggleMenu()
                    case "series pushed": navigation.path.append(SeriesRoute(id: DemoRecordedSeries.stickID, source: "test", hasAired: true, zoom: false))
                    default: navigation.select(.overview)
                    }
                    try await Task.sleep(for: .milliseconds(900))
                    let stall = watch.stop()
                    let counts = LayoutProbe.counts
                    print("SETTLE \(label): longest stall \(stall.ms) ms, \(Self.counts)")
                    #expect(stall < Self.budget, "\(label): the main thread stalled \(stall.ms) ms")
                    #expect((counts[.libraryBody] ?? 0) <= 6, "\(label): the Library's body ran \(counts[.libraryBody] ?? 0) times")
                    #expect((counts[.menuBody] ?? 0) <= 4, "\(label): the menu's body ran \(counts[.menuBody] ?? 0) times")
                    #expect((counts[.overviewBody] ?? 0) <= 8, "\(label): the landing's body ran \(counts[.overviewBody] ?? 0) times")
                }
            }
        }

        static var counts: String {
            LayoutProbe.counts.map { "\($0.key) \($0.value)" }.sorted().joined(separator: ", ")
        }

        /// One pose change is one adoption, Overview's body a few times and
        /// the split view's up to 11 (with the size class changing as well:
        /// 4–11 measured), and never a visibility change the viewer didn't
        /// make.
        static func expectBoundedWork(_ label: String) {
            let counts = LayoutProbe.counts
            #expect((counts[.adoptChange] ?? 0) <= 1, "\(label): adopted \(counts[.adoptChange] ?? 0) layouts")
            #expect((counts[.libraryBody] ?? 0) <= 16, "\(label): the Library's body ran \(counts[.libraryBody] ?? 0) times")
            #expect((counts[.overviewBody] ?? 0) <= 8, "\(label): Overview's body ran \(counts[.overviewBody] ?? 0) times")
        }

        /// As the device folds: the size class and the window's size change
        /// together inside the scene's animation, so the split view
        /// collapses or expands mid-animation (the device's hang report:
        /// `_prepareTransitionToLayout`, then the navigation bar's resize
        /// laying out the page).
        @Test(arguments: Page.allCases)
        func anAnimatedFoldHandsTheMainThreadBack(_ page: Page) async throws {
            for path in Self.paths {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let root = ShellView(initialTab: .library, initialLibrary: page.destination).environment(model)
                let window = try SnapshotWindow.show(root, in: path[0])
                defer { window.isHidden = true }
                window.rootViewController?.traitOverrides.horizontalSizeClass = Self.sizeClass(path[0])
                #expect(await SnapshotWindow.frames(until: { page.landed(model.ownerProfile) }, limit: 600), "\(page): its answer never landed")
                await SnapshotWindow.settle()

                for (from, to) in zip(path, path.dropFirst()) {
                    let label = "\(page) animated \(from.name)→\(to.name)"
                    LayoutProbe.counts = [:]
                    let watch = MainThreadWatch(label)
                    let clock = ContinuousClock()
                    let start = clock.now
                    UIView.animate(withDuration: 0.35) {
                        window.rootViewController?.traitOverrides.horizontalSizeClass = Self.sizeClass(to)
                        window.frame = CGRect(origin: .zero, size: to.size)
                        window.layoutIfNeeded()
                    }
                    let sync = start.duration(to: clock.now)
                    try await Task.sleep(for: .seconds(1))
                    let stall = watch.stop()
                    print("FOLD \(label): layout \(sync.ms) ms, longest stall \(stall.ms) ms, \(Self.counts)")
                    #expect(sync < Self.budget, "\(label): the fold's layout held the main thread \(sync.ms) ms")
                    #expect(stall < Self.budget, "\(label): the main thread stalled \(stall.ms) ms")
                    Self.expectBoundedWork(label)
                }
            }
        }

        /// One container in every pose (owner, 11 Dec): with a series pushed
        /// over History scrolled down, held tall → `middle` → held tall
        /// keeps the series on the stack, the stack's own controller, and
        /// History's scroll under it once the series is popped.
        @Test(arguments: ["wide", "closed"])
        func aFoldKeepsThePushedSeriesAndThePagesScroll(_ middle: String) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .history)
            let window = try SnapshotWindow.show(LibraryRoot(navigation: navigation).environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            // Demo History runs a few hundred points past the window held
            // tall: scrolled to its foot less a little, well away from its top.
            let room = { (scroll: UIScrollView) in
                scroll.contentSize.height + scroll.adjustedContentInset.bottom - scroll.bounds.height
            }
            #expect(await SnapshotWindow.frames(until: { Self.pageScroll(in: window).map { room($0) > 150 } == true }, limit: 600), "History never grew past the window: \(String(describing: Self.pageScroll(in: window)?.contentSize))")
            await SnapshotWindow.settle()
            let scroll = try #require(Self.pageScroll(in: window))
            let offset = CGPoint(x: 0, y: min(scroll.contentOffset.y + 300, room(scroll) - 20))
            #expect(offset.y - scroll.contentOffset.y > 100, "History scrolls only \(room(scroll))")
            Self.drag(scroll, to: offset)
            await SnapshotWindow.frames(10)
            let size = scroll.contentSize
            navigation.path.append(SeriesRoute(id: DemoRecordedSeries.stickID, source: "test", hasAired: true, zoom: false))
            #expect(await SnapshotWindow.frames(until: { Self.deepestStack(in: window)?.viewControllers.count == 2 }, limit: 300), "the series wasn't pushed")
            try await Task.sleep(for: .milliseconds(800))
            let stack = try #require(Self.deepestStack(in: window))
            let between = middle == "wide" ? SnapshotWindow.wide : SnapshotWindow.closed
            for pose in [between, SnapshotWindow.tall] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(1200))
                #expect(navigation.path.count == 1, "\(pose.name): the fold dropped the series")
                #expect(Self.deepestStack(in: window) === stack, "\(pose.name): the fold built the stack again")
                #expect(stack.viewControllers.count == 2, "\(pose.name): \(stack.viewControllers.count) controllers on the stack")
            }
            navigation.path.removeLast()
            try await Task.sleep(for: .milliseconds(1200))
            let after = try #require(Self.pageScroll(in: window), "no History after Back")
            #expect(after === scroll, "History's scroll view was built again")
            #expect(abs(after.contentSize.height - size.height) < 2, "History \(after.contentSize.height) tall after the folds, \(size.height) before")
            #expect(abs(after.contentOffset.y - offset.y) < 2, "History at \(after.contentOffset.y) after the folds, \(offset.y) before")
        }

        /// The Library page's own scroll view: the widest vertical one on
        /// screen that scrolls past its height.
        static func pageScroll(in window: UIWindow) -> UIScrollView? {
            var views: [UIView] = [window]
            var best: UIScrollView?
            while let view = views.popLast() {
                if let scroll = view as? UIScrollView, scroll.window != nil, !scroll.isHidden,
                   scroll.contentSize.height > scroll.bounds.height, scroll.bounds.width > (best?.bounds.width ?? 0) {
                    best = scroll
                }
                views.append(contentsOf: view.subviews)
            }
            return best
        }

        /// Scrolls as a drag does, through the delegate's drag calls: a bare
        /// `setContentOffset` never reaches SwiftUI's own record of where the
        /// scroll view is, which it puts back on its next layout.
        static func drag(_ scroll: UIScrollView, to offset: CGPoint) {
            let delegate = scroll.delegate
            delegate?.scrollViewWillBeginDragging?(scroll)
            scroll.setContentOffset(offset, animated: false)
            delegate?.scrollViewDidScroll?(scroll)
            var target = offset
            delegate?.scrollViewWillEndDragging?(scroll, withVelocity: .zero, targetContentOffset: &target)
            delegate?.scrollViewDidEndDragging?(scroll, willDecelerate: false)
        }

        static func deepestStack(in window: UIWindow) -> UINavigationController? {
            var best: UINavigationController?
            var controllers = window.rootViewController.map { [$0] } ?? []
            while let next = controllers.popLast() {
                if let nav = next as? UINavigationController, nav.viewIfLoaded?.window != nil,
                   nav.viewControllers.count > (best?.viewControllers.count ?? 0) {
                    best = nav
                }
                controllers.append(contentsOf: next.children)
            }
            return best
        }

        /// The outer display is compact; open, the Duo is regular.
        static func sizeClass(_ pose: SnapshotWindow.Pose) -> UIUserInterfaceSizeClass {
            pose.name == SnapshotWindow.closed.name ? .compact : .regular
        }
    }
}
