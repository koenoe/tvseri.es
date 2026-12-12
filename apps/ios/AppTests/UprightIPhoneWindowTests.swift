import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The series hero in real windows (dfdc8e0af): on an upright iPhone
    /// it hangs 24 above the tab bar floating at the foot, and on the Duo
    /// it draws what it drew before in every pose. The insets are UIKit's
    /// (`systemInsets`, on top of the simulator's), so the page's scroll
    /// view gets them as it does under a real tab bar.
    @MainActor
    struct UprightIPhoneWindowTests {
        private static let tulsaKing = 153_312

        /// The rating row clears the tab bar's room by 24 where the bar is at
        /// the foot (upright iPhones, the Duo held tall; before dfdc8e0af an
        /// upright iPhone's hero hung from the screen's foot, under the bar)
        /// and ends 32 above the screen's foot beside the Duo's bar (closed,
        /// open wide).
        @Test func theSeriesHeroHangsClearOfTheTabBarInEveryWindow() async throws {
            await SnapshotArtwork.tulsaKing()
            let room: CGFloat = 83
            let windows: [(pose: SnapshotWindow.Pose, insets: UIEdgeInsets?, foot: CGFloat)] = [
                (SnapshotWindow.Pose(name: "upright-440", size: CGSize(width: 440, height: 956), bar: 0), UIEdgeInsets(top: 62, left: 0, bottom: room, right: 0), 24),
                (SnapshotWindow.Pose(name: "upright-402", size: CGSize(width: 402, height: 874), bar: 0), UIEdgeInsets(top: 62, left: 0, bottom: room, right: 0), 24),
                (SnapshotWindow.Pose(name: "upright-375", size: CGSize(width: 375, height: 812), bar: 0), UIEdgeInsets(top: 50, left: 0, bottom: room, right: 0), 24),
                (SnapshotWindow.tall, UIEdgeInsets(top: 44, left: 0, bottom: room, right: 0), 24),
                (SnapshotWindow.closed, nil, 32),
                (SnapshotWindow.wide, nil, 32),
            ]
            for (pose, insets, foot) in windows {
                SnapshotFrames.frames = [:]
                let page = NavigationStack {
                    SeriesScreen(id: Self.tulsaKing)
                        .toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(page, in: pose, systemInsets: insets)
                defer { window.isHidden = true }
                let landed = await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["hero-actions"] }, quiet: 20)
                #expect(landed, "\(pose.name): the hero never settled")
                let actions = try #require(SnapshotFrames.frames["hero-actions"], "\(pose.name): no hero actions")
                let atFoot = insets != nil
                #expect(Pose(pose.size).tabBarAtFoot(windowSafeTop: insets?.top ?? 0) == atFoot, "\(pose.name): the rule puts the bar elsewhere")
                // The tab bar's room as the page sees it: the given room on
                // top of the simulator's home indicator.
                let barRoom = window.rootViewController?.view.safeAreaInsets.bottom ?? 0
                if atFoot {
                    #expect(barRoom >= room, "\(pose.name): the bar's room is \(barRoom)")
                    // UIKit's injected insets aren't a floating tab bar (the
                    // page's scroll view stops at them, where a real bar
                    // lets it run under the glass), so the exact place is
                    // the shell's; here the row must clear the bar by 24.
                    let clearance = pose.size.height - barRoom - actions.maxY
                    #expect(clearance >= foot - 1, "\(pose.name): the hero ends \(clearance) above the tab bar; at least \(foot) wanted")
                } else {
                    #expect(
                        abs(actions.maxY - (pose.size.height - foot)) <= 1,
                        "\(pose.name): the hero ends \(pose.size.height - actions.maxY) above the screen's foot; wanted \(foot)"
                    )
                }
            }
        }

        /// Closed, Settings' card still leaves the vertical bar its room on
        /// the trailing side: 8 from the leading edge, 8 from the bar (the
        /// shell's 84, as `SettingsEntranceWidthTests` draws it). The
        /// upright iPhone's full-width card is held by `ShellTabInsets`'
        /// property only: this Duo simulator's system draws its tab bar at
        /// the side in any phone-width `TabView`, so the shell can't be
        /// shown with the bar at the foot here.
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
