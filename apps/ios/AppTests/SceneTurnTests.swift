import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The scene's own geometry update, as the device's fold is: the
    /// simulator's screen turned on its side and back, which takes the
    /// window through UIKit's rotation (the trait change, the page's
    /// layout transition) rather than a frame set by hand. Only the
    /// watchdog's hang counts (`MainThreadWatch`).
    @MainActor
    struct SceneTurnTests {
        @Test(arguments: LibraryFoldTests.Page.allCases)
        func aTurnOfALibraryPageHandsTheMainThreadBack(_ page: LibraryFoldTests.Page) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            try await Self.turn(ShellView(initialTab: .library, library: LibraryNavigation(selection: page.destination)).environment(model), label: page.rawValue)
        }

        /// The device's sequence before its hang (10 Dec, 15:24): Overview on
        /// the outer display, scrolled down (the page's stack is lazy),
        /// turned on its side and straight back, the two orientation updates
        /// 60 ms apart. The simulator measures whole-point safe areas here,
        /// so this one passed before the row's fix too.
        @Test func overviewScrolledDownTurnsOnItsSideAndBack() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            try await Self.turn(ShellView(initialTab: .library, library: LibraryNavigation(selection: .overview)).environment(model), label: "overview scrolled down", scrolledDown: true, flick: true)
        }

        /// A person's page turned from the outer display (466 × 678) on its
        /// side: its rows (`EdgeRow`) measured a fractional safe area, and
        /// their margins sent the layout round until the watchdog stopped
        /// the run (`EdgeInsets.movedPastAPoint`).
        @Test func aTurnOfAPersonHandsTheMainThreadBack() async throws {
            try await Self.turn(PushedPerson().environment(DemoServices.model(.signedIn)), label: "person")
        }

        /// Shows `root` in a window the scene's size and turns the scene on
        /// its side and back. A turn's own cost on the simulator is seconds
        /// (a plain colour stalls 1.3–2.7 s, as the test host's own window
        /// turns too), so only the watchdog's hang counts here.
        ///
        /// - Parameters:
        ///   - scrolledDown: the page scrolled to its end first.
        ///   - flick: a turn on its side and straight back, 60 ms apart, as
        ///     the device logged before its hang.
        static func turn(_ root: some View, label: String, scrolledDown: Bool = false, flick: Bool = false) async throws {
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            try #require(try await SceneOrientation.turn(scene, to: .portrait), "\(label): the scene isn't upright to start")
            let window = SnapshotWindow.showBare(root, in: scene)
            do {
                try await turn(window, in: scene, label: label, scrolledDown: scrolledDown, flick: flick)
            } catch {
                window.isHidden = true
                try await SceneOrientation.turn(scene, to: .portrait)
                throw error
            }
            window.isHidden = true
            // Upright and still before the next suite: a turn still landing
            // took the next suite's keyboard with it.
            #expect(try await SceneOrientation.turn(scene, to: .portrait), "\(label): the scene didn't come back upright")
        }

        private static func turn(_ window: UIWindow, in scene: UIWindowScene, label: String, scrolledDown: Bool, flick: Bool) async throws {
            try await Task.sleep(for: .milliseconds(1500))
            if scrolledDown {
                let page = try #require(pageScrollView(in: window), "\(label): no page to scroll")
                page.setContentOffset(CGPoint(x: page.contentOffset.x, y: max(0, page.contentSize.height - page.bounds.height + page.adjustedContentInset.bottom)), animated: false)
                try await Task.sleep(for: .milliseconds(800))
            }
            if flick {
                let watch = MainThreadWatch("\(label) flicked on its side and back")
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight))
                try await Task.sleep(for: .milliseconds(60))
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait))
                _ = try await SceneOrientation.settle(scene, in: .portrait)
                try await Task.sleep(for: .seconds(1))
                print("FOLD \(label) flick: longest stall \(watch.stop().ms) ms")
            }

            for orientation in [UIInterfaceOrientationMask.landscapeRight, .portrait] {
                let before = window.bounds.size
                let watch = MainThreadWatch("\(label) turned \(orientation == .portrait ? "upright" : "on its side")")
                // Each turn waits until it has landed: on a busy simulator
                // one takes longer than the 2 s this waited, and the next
                // turn or suite started on a scene still turning.
                let landed = try await SceneOrientation.turn(scene, to: orientation)
                try await Task.sleep(for: .seconds(1))
                let stall = watch.stop()
                let name = "\(label) turn \(before)→\(window.bounds.size)"
                print("FOLD \(name): longest stall \(stall.ms) ms")
                #expect(landed && before != window.bounds.size, "\(name): the scene never turned")
            }
        }

        /// The tallest scroll view that scrolls vertically: the page's own.
        static func pageScrollView(in view: UIView) -> UIScrollView? {
            view.descendants(UIScrollView.self)
                .filter { $0.contentSize.height > $0.bounds.height + 1 }
                .max { $0.bounds.height < $1.bounds.height }
        }
    }
}

/// A person pushed on a stack, as the app opens one.
private struct PushedPerson: View {
    @State private var path = [PersonRoute(id: 17_419)]

    var body: some View {
        NavigationStack(path: $path) {
            Color.black
                .seriesNavigation()
        }
    }
}
