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
                try await Task.sleep(for: .milliseconds(1500))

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
        /// both ways: the panel put away open wide, the menu slid over the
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
                try await Task.sleep(for: .milliseconds(1200))
                switch state {
                case .menu: break
                case .panelHidden: navigation.togglePanel()
                case .menuOverPage: navigation.columnVisibility = .all
                case .seriesPushed: navigation.push(SeriesRoute(id: DemoRecordedSeries.stickID, source: "test", hasAired: true, zoom: false))
                }
                try await Task.sleep(for: .milliseconds(800))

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
            #expect((counts[.visibilityChange] ?? 0) == 0, "\(label): the fold changed the menu's visibility \(counts[.visibilityChange] ?? 0) times")
            #expect((counts[.splitBody] ?? 0) <= 16, "\(label): the split view's body ran \(counts[.splitBody] ?? 0) times")
            #expect((counts[.overviewBody] ?? 0) <= 8, "\(label): Overview's body ran \(counts[.overviewBody] ?? 0) times")
        }

        /// The scene's own geometry update, as the device's fold is: the
        /// simulator's screen turned on its side and back, which takes the
        /// window through UIKit's rotation (the trait change, the split
        /// view's layout transition) rather than a frame set by hand.
        @Test(arguments: Page.allCases)
        func aTurnOfTheSceneHandsTheMainThreadBack(_ page: Page) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            try await Self.turn(ShellView(initialTab: .library, initialLibrary: page.destination).environment(model), label: page.rawValue)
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
                try await Task.sleep(for: .milliseconds(1500))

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

        /// The outer display is compact; open, the Duo is regular.
        static func sizeClass(_ pose: SnapshotWindow.Pose) -> UIUserInterfaceSizeClass {
            pose.name == SnapshotWindow.closed.name ? .compact : .regular
        }

        static func sceneWindow(_ root: some View, in scene: UIWindowScene) -> UIWindow {
            let controller = UIHostingController(rootView: root.windowLayout().tint(.white))
            let window = UIWindow(windowScene: scene)
            window.frame = scene.effectiveGeometry.coordinateSpace.bounds
            window.rootViewController = controller
            window.makeKeyAndVisible()
            return window
        }

        /// Shows `root` in a window the scene's size and turns the scene on
        /// its side and back. A turn's own cost on the simulator is seconds
        /// (a plain colour stalls 1.3–2.7 s, as the test host's own window
        /// turns too), so only the watchdog's hang counts here.
        static func turn(_ root: some View, label: String) async throws {
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait))
            try await Task.sleep(for: .milliseconds(600))
            let window = sceneWindow(root, in: scene)
            defer {
                window.isHidden = true
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait))
            }
            try await Task.sleep(for: .milliseconds(1500))

            for orientation in [UIInterfaceOrientationMask.landscapeRight, .portrait] {
                let before = window.bounds.size
                let watch = MainThreadWatch("\(label) turned \(orientation == .portrait ? "upright" : "on its side")")
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: orientation))
                try await Task.sleep(for: .seconds(2))
                let stall = watch.stop()
                let name = "\(label) turn \(before)→\(window.bounds.size)"
                print("FOLD \(name): longest stall \(stall.ms) ms")
                #expect(before != window.bounds.size, "\(name): the scene never turned")
            }
        }
    }
}

/// Pings the main queue from a thread of its own every 5 ms and keeps the
/// longest a ping waited: how long the main thread went without handing
/// back. Silent for 8 s, it stops the run with its label, as the device's
/// watchdog kills the app at 10.
final class MainThreadWatch: @unchecked Sendable {
    private let label: String
    private let lock = NSLock()
    private var longest: UInt64 = 0
    private var lastAnswer = DispatchTime.now().uptimeNanoseconds
    private var running = true

    init(_ label: String) {
        self.label = label
        let thread = Thread { [self] in run() }
        thread.qualityOfService = .userInteractive
        thread.start()
    }

    /// Stops pinging; the longest wait.
    func stop() -> Duration {
        lock.withLock {
            running = false
            return .nanoseconds(Int64(longest))
        }
    }

    private func run() {
        while lock.withLock({ running }) {
            let sent = DispatchTime.now().uptimeNanoseconds
            DispatchQueue.main.async { [self] in
                let now = DispatchTime.now().uptimeNanoseconds
                lock.withLock {
                    longest = max(longest, now - sent)
                    lastAnswer = now
                }
            }
            Thread.sleep(forTimeInterval: 0.005)
            // The main thread may have answered after `now` was read.
            let now = DispatchTime.now().uptimeNanoseconds
            let last = lock.withLock { lastAnswer }
            if now > last, now - last > 8_000_000_000 {
                fatalError("the main thread hung for 8 s: \(label)")
            }
        }
    }
}

private extension Duration {
    var ms: Int {
        let (seconds, attoseconds) = components
        return Int(seconds) * 1000 + Int(attoseconds / 1_000_000_000_000_000)
    }
}
