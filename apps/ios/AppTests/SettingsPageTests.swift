import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings is one page on the tab's stack in every pose: a fold or a
    /// turn changes its layout and nothing else.
    @MainActor
    struct SettingsPageTests {
        /// A section stays open through every turn, its scroll with it, its
        /// answer never read again
        @Test func aSectionAndItsScrollComeThroughEveryTurn() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.acknowledgements)
            // Long enough to scroll in every pose
            navigation.openLicence(try #require(Acknowledgement.all.first).id)
            let place = SettingsPlace(navigation: navigation)
            let window = try SnapshotWindow.show(SettingsHost(stack: SettingsStack(place)).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            let first = try #require(Self.scroll(in: window))
            first.setContentOffset(CGPoint(x: 0, y: 120), animated: false)
            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame.size = pose.size
                _ = await SnapshotWindow.settle()
                let scroll = try #require(Self.scroll(in: window))
                Measures.record("settings \(pose.name): at \(scroll.contentOffset.y) of \(scroll.contentSize.height) in \(scroll.bounds.height), \(scroll === first ? "the same" : "another")")
                #expect(scroll.contentOffset.y > 60, "\(pose.name): its scroll is gone, at \(scroll.contentOffset.y)")
                #expect(place.navigation == navigation, "\(pose.name): at \(place.navigation)")
            }
        }

        /// The section's scroll, under a finger right of any sidebar
        private static func scroll(in window: UIWindow) -> UIScrollView? {
            var view = window.hitTest(CGPoint(x: window.bounds.width * 0.6, y: window.bounds.midY), with: nil)
            while let next = view, !(next is UIScrollView) { view = next.superview }
            return view as? UIScrollView
        }

        /// One Settings a tab: asked for again on top it goes there; under a
        /// page of its own, or once left, a new one opens
        @Test func aTabHasOneSettingsOnTop() {
            let levels = SettingsLevels()
            var stack = NavigationPath([1])
            let path = Binding { stack } set: { stack = $0 }
            func open(_ section: SettingsSection?) {
                var navigation = SettingsNavigation()
                if let section { navigation.open(section) }
                levels.open(navigation, on: .home, path: path, toast: ToastCenter())
                levels.pathChanged(on: .home, count: stack.count)
            }
            open(nil)
            open(.passkeys)
            #expect(stack.count == 2)
            #expect(levels.depth(on: .home) == 1)
            #expect(levels.depth(on: .library) == nil)
            stack.removeLast()
            levels.pathChanged(on: .home, count: stack.count)
            #expect(levels.depth(on: .home) == nil)
            open(nil)
            #expect(stack.count == 2)
        }
    }
}
