import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Duo after dfdc8e0af, in real windows: the upright-iPhone rule
    /// (`Pose.tabBarAtFoot`) changed nothing it draws. The upright iPhone
    /// itself is held by `UprightIPhonePropertyTests`: this simulator is
    /// the Duo's, and its system draws the tab bar at the side in any
    /// phone-width window, so an iPhone's foot bar can't be hosted here.
    @MainActor
    struct UprightIPhoneWindowTests {
        private static let tulsaKing = 153_312

        /// Closed and open wide the hero's rating row still ends 32 above
        /// the screen's foot.
        @Test func theSeriesHeroStillHangsFromTheDuosScreenFoot() async throws {
            await SnapshotArtwork.tulsaKing()
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                SnapshotFrames.frames = [:]
                let page = NavigationStack {
                    SeriesScreen(id: Self.tulsaKing)
                        .toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(page, in: pose)
                defer { window.isHidden = true }
                let landed = await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["hero-actions"] }, quiet: 20)
                #expect(landed, "\(pose.name): the hero never settled")
                let actions = try #require(SnapshotFrames.frames["hero-actions"], "\(pose.name): no hero actions")
                #expect(
                    abs(actions.maxY - (pose.size.height - 32)) <= 1,
                    "\(pose.name): the hero ends \(pose.size.height - actions.maxY) above the screen's foot; wanted 32"
                )
            }
        }

        /// Closed, Settings' card still leaves the vertical bar its room on
        /// the trailing side: 8 from the leading edge, 8 from the bar (the
        /// shell's 84, as `SettingsEntranceWidthTests` draws it).
        @Test func aClosedCardStillLeavesTheDuosBarItsRoom() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let overlays = OverlayPresenter<ShellSheet>()
            let window = try SnapshotWindow.show(
                ShellView(initialTab: .home, overlays: overlays).environment(model),
                in: SnapshotWindow.closed
            )
            defer { window.isHidden = true }
            await SnapshotWindow.frames(30)

            let before = Set(Self.scrollViews(in: window).map(ObjectIdentifier.init))
            overlays.open(.settings)
            var frame: CGRect?
            let settled = await SnapshotWindow.frames(untilStill: {
                frame = Self.scrollViews(in: window)
                    .filter { !before.contains(ObjectIdentifier($0)) && $0.window != nil }
                    .map { $0.convert($0.bounds, to: window) }
                    .reduce(nil) { $0?.union($1) ?? $1 }
                return frame.map { [$0.minX.rounded(), $0.maxX.rounded()] }
            }, quiet: 20)
            #expect(settled, "Settings never came to rest")
            let card = try #require(frame, "Settings drew no scroll view")
            let trailing = window.bounds.width - card.maxX
            #expect(abs(card.minX - Spacing.s8) <= 1, "the card starts \(card.minX) in")
            #expect(abs(trailing - (84 + Spacing.s8)) <= 1, "the card ends \(trailing) from the trailing edge; the bar's 84 + 8 wanted")
        }

        private static func scrollViews(in view: UIView) -> [UIScrollView] {
            var found: [UIScrollView] = []
            var stack = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView, !scroll.isHidden, scroll.bounds.width > 1 {
                    found.append(scroll)
                }
                stack.append(contentsOf: next.subviews)
            }
            return found
        }
    }
}
