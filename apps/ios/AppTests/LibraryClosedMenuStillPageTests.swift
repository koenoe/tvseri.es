import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The page under the modal menu never moves (owner on the Duo, 11 Dec):
    /// closed, opening the Library's menu took the page's actions out of the
    /// bar, and the landing jumped up about 45 pt the moment the card began
    /// to slide in.
    @MainActor
    struct LibraryClosedMenuStillPageTests {
        @Test func closedTheLandingHoldsStillWhileTheMenuOpens() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let navigation = LibraryNavigation(selection: .overview)
            let root = ShellView(initialTab: .library, library: navigation).environment(model)
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            // The landing's top (it has no header since 11 Dec: the bar's
            // identity pill says whose it is).
            let top = { SnapshotFrames.frames["library-page-top"]?.minY }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("library-page-top", in: window.bounds) && SnapshotFrames.frames["identity-pill"] != nil }, limit: 400), "no landing")
            await SnapshotWindow.frames(untilStill: top)
            let before = try #require(top())

            // As the menu button does it.
            withAnimation(.default) { navigation.toggleMenu() }
            var tops: [CGFloat] = []
            for _ in 0..<60 {
                await SnapshotWindow.frames(1)
                tops.append(top() ?? .nan)
            }
            #expect(navigation.isClosedMenuOverPage, "the menu never opened")
            #expect(SnapshotFrames.isShown("library-page-top", in: window.bounds), "the landing left the page")
            let moved = tops.enumerated().filter { !(abs($0.element - before) <= 0.5) }
            #expect(moved.isEmpty, "the landing's top left \(before) while the menu opened: \(moved.map { "frame \($0.offset): \($0.element)" })")

            // Still modal: none of the page's actions is in the bar under
            // it, nor the identity pill (it leaves with them).
            let pageItems = ToolbarItems.shown(in: window).filter { !["Hide menu", "Settings"].contains($0.label) }
            #expect(pageItems.isEmpty, "the page's actions in the bar with the menu open: \(pageItems)")

            // The page's own bar keeps its menu button for its height, out of
            // reach: a tap at its leading corner lands on the menu, not on it.
            let pageBar = try #require(Self.bars(in: window).max { $0.bounds.width < $1.bounds.width }, "no page bar")
            let frame = pageBar.convert(pageBar.bounds, to: window)
            let corner = CGPoint(x: frame.minX + 30, y: frame.midY)
            let hit = window.hitTest(corner, with: nil)
            #expect(hit.map { !$0.isDescendant(of: pageBar) } ?? true, "a tap at \(corner) reaches the page's bar under the menu: \(String(describing: hit))")
        }

        /// Every navigation bar on screen: the card's and the page's.
        private static func bars(in window: UIWindow) -> [UINavigationBar] {
            var views: [UIView] = [window]
            var found: [UINavigationBar] = []
            while let view = views.popLast() {
                if let bar = view as? UINavigationBar, !bar.isHidden, bar.alpha > 0 {
                    found.append(bar)
                }
                views.append(contentsOf: view.subviews)
            }
            return found
        }
    }
}
