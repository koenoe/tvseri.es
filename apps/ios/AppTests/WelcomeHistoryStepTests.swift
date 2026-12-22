import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome's connect step is Settings' Connected apps list: the
    /// member's services folded past `shown`, a link still to sync open on
    /// its own, Plex under Media server, and Finish without connecting until
    /// the step needs nothing more.
    @MainActor
    struct WelcomeHistoryStepTests {
        @Test(arguments: ["closed", "wide"])
        func theStepFoldsItsCardsAndUnfoldsOnMore(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = DemoContract.answer("welcome-history/just-linked")
            let history = try JSONDecoder().decode(WelcomeHistory.self, from: Data(answer.utf8))
            let expand = try #require(history.expand)
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": answer])
            await model.refresh()
            let run = WelcomeRun(at: .history, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            #expect(await element(in: window) { $0 == expand.more } != nil, "\(poseName): no \(expand.more)")
            let past = history.cards[history.shown].name
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix(past) } == nil, "\(poseName): \(past) shows before More")
            #expect(await element(in: window) { $0.contains(history.groups.mediaServer.note) } != nil, "\(poseName): no Media server")
            #expect(await element(in: window) { $0 == history.foot.label } != nil, "\(poseName): no \(history.foot.label)")
            await SnapshotWindow.settle()
            Self.shoot(window, "welcome-history-\(poseName)")

            let more = try #require(AccessibilityTree.first(in: window) { $0 == expand.more })
            _ = more.accessibilityActivate()
            #expect(await element(in: window) { $0.hasPrefix(past) } != nil, "\(poseName): More didn't unfold \(past)")
            #expect(await element(in: window) { $0 == expand.fewer } != nil, "\(poseName): no \(expand.fewer)")
            await SnapshotWindow.settle()
            Self.shoot(window, "welcome-history-more-\(poseName)")
        }

        /// A first sync's Sync now, the step's one button, stands clear of
        /// the foot's fade at rest (18 Dec: its lower half was under it),
        /// whichever choice is made; larger type can scroll it clear
        @Test(arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility3], ["Since", "Everything"])
        func syncNowStandsClearOfTheFoot(_ typeSize: DynamicTypeSize, _ choice: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": DemoContract.answer("welcome-history/just-linked")])
            await model.refresh()
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(WelcomeCover(run: WelcomeRun(at: .history, model: model), onClose: {}).environment(\.dynamicTypeSize, typeSize).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let pick = try #require(await element(in: window) { $0 == choice }, "no \(choice)")
            _ = pick.accessibilityActivate()
            await SnapshotWindow.settle()
            // The flash round it has gone
            await SnapshotWindow.frames(150)
            Self.shoot(window, "welcome-sync-now-\(typeSize)-\(choice)")
            if typeSize > .large {
                let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
                let at = try #require(SnapshotFrames.frames["pass-sync-now"])
                scroll.contentOffset.y += at.maxY - 420
                await SnapshotWindow.frames(20)
                Self.shoot(window, "welcome-sync-now-\(typeSize)-\(choice)-scrolled")
            }
            let button = try #require(SnapshotFrames.frames["pass-sync-now"])
            #expect(button.width > 60 && button.height >= 40)
            let image = SnapshotWindow.draw(window)
            // Past the capsule's round ends
            for x in [button.minX + button.height / 2 + 4, button.maxX - button.height / 2 - 4] {
                let foot = try ConnectedAppsSettingsTests.pixel(image, at: CGPoint(x: x, y: button.maxY - 3))
                #expect(foot.prefix(3).allSatisfy { $0 >= 250 }, "the fade lies over Sync now: \(foot) at its foot, \(button)")
                let round = try ConnectedAppsSettingsTests.pixel(image, at: CGPoint(x: x, y: button.minY - 3))
                #expect(round.prefix(3).allSatisfy { $0 < 110 }, "a ring left round Sync now: \(round)")
            }
        }

        /// The step comes to rest without a dropped frame, then prewarms its
        /// passes (the first issue's cost, paid unseen) inside the prewarm's
        /// own line, once
        @Test(arguments: ["closed", "tall"])
        func theStepPrewarmsItsPassesWithoutADroppedFrame(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = DemoContract.answer("welcome-history/just-linked")
            let history = try JSONDecoder().decode(WelcomeHistory.self, from: Data(answer.utf8))
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": answer])
            await model.refresh()
            let (runs, finished, budget) = (PassPrewarmRuns.count, PassPrewarmRuns.finished, PassPrewarmRuns.budget)
            let awake = KeepAwake()
            defer { awake.stop() }
            let run = WelcomeRun(at: .history, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            #expect(await element(in: window) { $0 == history.foot.label } != nil, "\(poseName): the step never showed")
            // The step coming to rest, then its prewarm. The first gap holds
            // the walk that found the step
            let coming = FrameGaps()
            await SnapshotWindow.frames(until: { PassPrewarmRuns.count > runs }, limit: 120)
            let step = coming.stop()
            let unseen = FrameGaps()
            await SnapshotWindow.frames(until: { PassPrewarmRuns.finished > finished }, limit: 120)
            let prewarm = unseen.stop()
            Measures.record("welcome history \(poseName): \(step.frames) frames to rest, drops [\(step.dropsLine)]; the prewarm at rest: \(prewarm.frames) frames, longest \(prewarm.longest.ms) ms at \(prewarm.longestAt)")
            #expect(step.frames > 5, "\(poseName): the prewarm started \(step.frames) frames after the step showed")
            #expect(step.droppedAfterFirst == 0, "\(poseName): \(step.droppedAfterFirst) dropped as the step came to rest: \(step.dropsLine)")
            #expect(PassPrewarmRuns.count == runs + 1 && PassPrewarmRuns.finished == finished + 1, "\(poseName): the prewarm ran \(PassPrewarmRuns.count - runs)×")
            #expect(prewarm.longest <= budget, "\(poseName): the prewarm held a frame for \(prewarm.longest.ms) ms, its line is \(budget.ms) ms")
        }

        private func gone(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> Bool {
            var left = true
            await SnapshotWindow.frames(until: {
                left = AccessibilityTree.first(in: window, where: matches) != nil
                return !left
            }, limit: 600)
            return !left
        }

        private static func shoot(_ window: UIWindow, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "\(name).png"))
        }

        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 600)
            return found
        }
    }
}
