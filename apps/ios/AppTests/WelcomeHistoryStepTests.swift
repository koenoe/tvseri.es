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
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func theStepFoldsItsCardsAndUnfoldsOnMore(_ pose: SnapshotWindow.Pose) async throws {
            let answer = DemoContract.answer("welcome-history/just-linked")
            let history = try JSONDecoder().decode(WelcomeHistory.self, from: Data(answer.utf8))
            let expand = try #require(history.expand)
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": answer])
            await model.refresh()
            let run = WelcomeRun(at: .history, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            #expect(await AccessibilityTree.element(in: window, limit: 600) { $0 == expand.more } != nil, "\(pose.name): no \(expand.more)")
            let past = history.cards[history.shown].name
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix(past) } == nil, "\(pose.name): \(past) shows before More")
            #expect(await AccessibilityTree.element(in: window, limit: 600) { $0.contains(history.groups.mediaServer.note) } != nil, "\(pose.name): no Media server")
            #expect(await AccessibilityTree.element(in: window, limit: 600) { $0 == history.foot.label } != nil, "\(pose.name): no \(history.foot.label)")
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "welcome-history-\(pose.name)")

            let more = try #require(AccessibilityTree.first(in: window) { $0 == expand.more })
            _ = more.accessibilityActivate()
            #expect(await AccessibilityTree.element(in: window, limit: 600) { $0.hasPrefix(past) } != nil, "\(pose.name): More didn't unfold \(past)")
            #expect(await AccessibilityTree.element(in: window, limit: 600) { $0 == expand.fewer } != nil, "\(pose.name): no \(expand.fewer)")
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "welcome-history-more-\(pose.name)")
        }

        /// A first sync's Sync now, the step's one button, stands clear of
        /// the foot's fade at rest (18 Dec: its lower half was under it),
        /// whichever choice is made; larger type can scroll it clear
        @Test(arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility3], ["Since", "Everything"])
        func syncNowStandsClearOfTheFoot(_ typeSize: DynamicTypeSize, _ choice: String) async throws {
            let pose = SnapshotWindow.closed
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": DemoContract.answer("welcome-history/just-linked")])
            await model.refresh()
            let window = try SnapshotWindow.show(WelcomeCover(run: WelcomeRun(at: .history, model: model), onClose: {}).environment(\.dynamicTypeSize, typeSize).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let pick = try #require(await AccessibilityTree.element(in: window, limit: 600) { $0 == choice }, "no \(choice)")
            _ = pick.accessibilityActivate()
            await SnapshotWindow.settle()
            // The flash round it has gone
            await SnapshotWindow.frames(150)
            SnapshotPNG.save(window, as: "welcome-sync-now-\(typeSize)-\(choice)")
            if typeSize > .large {
                let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
                let at = try #require(SnapshotFrames.frames["pass-sync-now"])
                scroll.contentOffset.y += at.maxY - 420
                await SnapshotWindow.frames(20)
                SnapshotPNG.save(window, as: "welcome-sync-now-\(typeSize)-\(choice)-scrolled")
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
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.tall])
        func theStepPrewarmsItsPassesWithoutADroppedFrame(_ pose: SnapshotWindow.Pose) async throws {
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
            #expect(await AccessibilityTree.element(in: window, limit: 600) { $0 == history.foot.label } != nil, "\(pose.name): the step never showed")
            // The step coming to rest, then its prewarm. The first gap holds
            // the walk that found the step
            let coming = FrameGaps()
            await SnapshotWindow.frames(until: { PassPrewarmRuns.count > runs }, limit: 120)
            let step = coming.stop()
            let unseen = FrameGaps()
            await SnapshotWindow.frames(until: { PassPrewarmRuns.finished > finished }, limit: 120)
            let prewarm = unseen.stop()
            Measures.record("welcome history \(pose.name): \(step.frames) frames to rest, drops [\(step.dropsLine)]; the prewarm at rest: \(prewarm.frames) frames, longest \(prewarm.longest.ms) ms at \(prewarm.longestAt)")
            #expect(step.frames > 5, "\(pose.name): the prewarm started \(step.frames) frames after the step showed")
            #expect(step.droppedAfterFirst == 0, "\(pose.name): \(step.droppedAfterFirst) dropped as the step came to rest: \(step.dropsLine)")
            #expect(PassPrewarmRuns.count == runs + 1 && PassPrewarmRuns.finished == finished + 1, "\(pose.name): the prewarm ran \(PassPrewarmRuns.count - runs)×")
            #expect(prewarm.longest <= budget, "\(pose.name): the prewarm held a frame for \(prewarm.longest.ms) ms, its line is \(budget.ms) ms")
        }
    }
}
