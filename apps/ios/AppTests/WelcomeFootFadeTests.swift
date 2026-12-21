import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The history step's fade above its foot: it ends at the bar and covers
    /// nothing the step scrolls to (owner, 21 Dec: "Fewer services" stayed
    /// half under it at the end of the scroll).
    @MainActor
    struct WelcomeFootFadeTests {
        /// White under the step's own bars, so the drawing is the fade
        private struct Page: View {
            var body: some View {
                ScrollView { Color.white.frame(height: 3000) }
                    .welcomeFootClear()
                    .scrollEdgeEffectHidden(true, for: .bottom)
                    .safeAreaBar(edge: .top, spacing: 0) { Color.clear.frame(height: 60) }
                    .safeAreaBar(edge: .bottom, spacing: 0) { Color.clear.frame(height: 44).welcomeFootFrame() }
                    .background(.black)
            }
        }

        @Test func theFadeEndsAtTheBar() async throws {
            for pose in SnapshotWindow.welcomePoses {
                let window = try SnapshotWindow.show(Page(), in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.settle()
                let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
                scroll.contentOffset.y = 600
                await SnapshotWindow.frames(20)
                let foot = Self.foot(of: scroll, in: window)
                let image = SnapshotWindow.draw(window)
                func white(_ up: CGFloat) throws -> Int {
                    Int(try ConnectedAppsSettingsTests.pixel(image, at: CGPoint(x: pose.size.width / 2, y: foot - up))[0])
                }
                let above = try white(WelcomeLayout.footFade + 2)
                let middle = try white(WelcomeLayout.footFade / 2)
                let under = try white(-2)
                #expect(above >= 250, "\(pose.name): faded above its reach (\(above))")
                #expect((90...165).contains(middle), "\(pose.name): not half-way in the middle (\(middle))")
                #expect(under <= 5, "\(pose.name): shows under the bar (\(under))")
            }
        }

        @Test func theLastButtonScrollsClearOfTheFade() async throws {
            for pose in SnapshotWindow.welcomePoses {
                let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": try Self.contract("welcome-history/just-linked.json")])
                await model.refresh()
                let run = WelcomeRun(at: .history, model: model)
                let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
                defer { window.isHidden = true }
                AccessibilityTree.enable()
                try #require(await SnapshotWindow.frames(until: { run.settings.welcomeHistory?.expand != nil }, limit: 600))
                let expand = try #require(run.settings.welcomeHistory?.expand)
                let folded = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == expand.more } != nil }, limit: 600)
                try #require(folded, "\(pose.name): no \(expand.more)")
                let more = try #require(AccessibilityTree.first(in: window) { $0 == expand.more })
                #expect(more.accessibilityActivate())
                await SnapshotWindow.settle()
                let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
                scroll.contentOffset.y = max(-scroll.adjustedContentInset.top, scroll.contentSize.height + scroll.adjustedContentInset.bottom - scroll.bounds.height)
                await SnapshotWindow.settle()
                let foot = Self.foot(of: scroll, in: window)
                let lowest = AccessibilityTree.elements(in: window) { !$0.isEmpty }
                    .map { AccessibilityTree.frame(of: $0, in: window).maxY }
                    .filter { $0 <= foot }
                    .max() ?? 0
                #expect(lowest > foot - 160 || pose.name == "promax" || pose.name == "tall", "\(pose.name): not at its end")
                #expect(lowest <= foot - WelcomeLayout.footFade, "\(pose.name): the last button ends \(foot - lowest) above the bar, under the fade")
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "welcome-history-end-\(pose.name).png"))
                }
            }
        }

        /// Where the foot's bar starts, in the window
        private static func foot(of scroll: UIScrollView, in window: UIWindow) -> CGFloat {
            scroll.convert(scroll.bounds, to: window).maxY - scroll.adjustedContentInset.bottom
        }

        private static func contract(_ path: String) throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try String(contentsOf: file, encoding: .utf8)
        }
    }
}
