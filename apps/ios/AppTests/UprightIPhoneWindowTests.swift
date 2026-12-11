import Core
import Observation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// An upright iPhone other than the Duo in a real window (dfdc8e0af):
    /// a 440 × 956 window with the status bar's 62 on top and the tab bar
    /// floating at the foot. The series hero hangs 24 above that bar, and a
    /// closed card runs the full width even after the window was one with a
    /// side bar; on the Duo, in every pose, both draw what they drew before.
    @MainActor
    struct UprightIPhoneWindowTests {
        private static let tulsaKing = 153_312

        /// The hero's last block (its rating and circles) sits 24 above a
        /// tab bar at the foot and 32 above the screen's foot where the bar
        /// is at the side: on every upright iPhone, and on the Duo's three
        /// poses (held tall with its floating bar's room).
        @Test func theSeriesHeroHangsClearOfTheTabBarInEveryWindow() async throws {
            await SnapshotArtwork.tulsaKing()
            let windows: [(SnapshotWindow.Pose, foot: CGFloat)] = [
                (SnapshotWindow.upright, 24),
                (SnapshotWindow.Pose(name: "upright-375", size: CGSize(width: 375, height: 812), bar: 0, top: 50, bottom: 83), 24),
                (SnapshotWindow.Pose(name: "upright-402", size: CGSize(width: 402, height: 874), bar: 0, top: 62, bottom: 83), 24),
                (SnapshotWindow.closed, 32),
                (SnapshotWindow.wide, 32),
                (SnapshotWindow.Pose(name: "tall-bar", size: SnapshotWindow.tall.size, bar: 0, bottom: 84), 24),
            ]
            for (pose, foot) in windows {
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
                // Where the tab bar floats at the foot its room is the
                // window's bottom inset; beside the Duo's bar the screen's
                // foot is the window's.
                let barAtFoot = Pose(pose.size).tabBarAtFoot(windowSafeTop: pose.top)
                let screenFoot = barAtFoot ? pose.size.height - pose.bottom : pose.size.height
                #expect(barAtFoot == (foot == 24), "\(pose.name): bar at the foot is \(barAtFoot)")
                #expect(
                    abs(actions.maxY - (screenFoot - foot)) <= 1,
                    "\(pose.name): the hero ends at \(actions.maxY), \(screenFoot - actions.maxY) above \(barAtFoot ? "the tab bar" : "the screen's foot"); wanted \(foot)"
                )
            }
        }

        /// Settings' closed card keeps the same gap on both sides where the
        /// tab bar floats at the foot, and on the Duo closed leaves the
        /// vertical bar's room on the trailing side: also when the window
        /// was the Duo's closed one first, whose side inset the shell keeps
        /// through a report without one (owner, 11 Dec: Settings on a 16 Pro
        /// Max came in narrowed by the Duo's bar).
        @Test func aClosedCardRunsTheFullWidthWithoutASideBar() async throws {
            let room = Room(SnapshotWindow.closed)
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let overlays = OverlayPresenter<ShellSheet>()
            let window = try Self.show(
                ShellView(initialTab: .home, overlays: overlays).environment(model),
                room: room
            )
            defer { window.isHidden = true }
            await SnapshotWindow.frames(30)

            let duo = try await Self.settingsGaps(in: window, overlays: overlays)
            #expect(abs(duo.trailing - duo.leading - SnapshotWindow.closed.bar) <= 1, "the Duo closed: gaps \(duo), the bar's \(SnapshotWindow.closed.bar) not left on the trailing side")

            for pose in [SnapshotWindow.upright, SnapshotWindow.closed, SnapshotWindow.upright] {
                room.pose = pose
                window.frame = CGRect(origin: .zero, size: pose.size)
                await SnapshotWindow.frames(30)
                let gaps = try await Self.settingsGaps(in: window, overlays: overlays)
                let sideBar = Pose(pose.size).tabBarAtFoot(windowSafeTop: pose.top) ? 0 : pose.bar
                #expect(abs(gaps.trailing - gaps.leading - sideBar) <= 1, "\(pose.name): gaps \(gaps), wanted \(sideBar) more on the trailing side")
                #expect(gaps.leading <= Spacing.s8 + 16, "\(pose.name): the card starts \(gaps.leading) in")
            }
        }

        /// Opens Settings and measures how far its card's content stays from
        /// the window's sides, then puts it away.
        private static func settingsGaps(in window: UIWindow, overlays: OverlayPresenter<ShellSheet>) async throws -> (leading: CGFloat, trailing: CGFloat) {
            let before = Set(scrollViews(in: window).map(ObjectIdentifier.init))
            overlays.open(.settings)
            var frame: CGRect?
            let settled = await SnapshotWindow.frames(untilStill: {
                frame = scrollViews(in: window)
                    .filter { !before.contains(ObjectIdentifier($0)) && $0.window != nil }
                    .map { $0.convert($0.bounds, to: window) }
                    .reduce(nil) { $0?.union($1) ?? $1 }
                return frame.map { [$0.minX.rounded(), $0.maxX.rounded()] }
            }, quiet: 20)
            #expect(settled, "Settings never came to rest")
            overlays.close()
            let gone = await SnapshotWindow.frames(until: { overlays.activeTarget == nil && !overlays.isDismissing })
            #expect(gone, "Settings never went")
            await SnapshotWindow.frames(30)
            let card = try #require(frame, "Settings drew no scroll view")
            return (card.minX, window.bounds.width - card.maxX)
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

        /// The window's insets as a pose gives them, changeable in place, so
        /// one window can turn from the Duo's closed screen to an iPhone's.
        @Observable final class Room {
            var pose: SnapshotWindow.Pose
            init(_ pose: SnapshotWindow.Pose) { self.pose = pose }
        }

        private struct Rooms<Content: View>: View {
            let room: Room
            let content: Content

            var body: some View {
                content
                    .windowLayout()
                    .safeAreaPadding(.trailing, room.pose.bar)
                    .safeAreaPadding(.top, room.pose.top)
                    .safeAreaPadding(.bottom, room.pose.bottom)
                    .tint(.white)
            }
        }

        private static func show(_ root: some View, room: Room) throws -> UIWindow {
            let controller = UIHostingController(rootView: Rooms(room: room, content: root))
            controller.safeAreaRegions = []
            controller.view.backgroundColor = UIColor(named: "Ground")
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
                throw SnapshotWindow.SnapshotError.noScene
            }
            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(origin: .zero, size: room.pose.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            return window
        }
    }
}
