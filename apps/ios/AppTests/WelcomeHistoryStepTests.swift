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
            let answer = try Self.contract("welcome-history/just-linked.json")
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

        /// The step comes to rest and prewarms its passes (the first
        /// issue's cost, paid unseen) without a dropped frame, once
        @Test(arguments: ["closed", "tall"])
        func theStepPrewarmsItsPassesWithoutADroppedFrame(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("welcome-history/just-linked.json")
            let history = try JSONDecoder().decode(WelcomeHistory.self, from: Data(answer.utf8))
            let model = DemoServices.model(.signedIn, answers: ["/api/app/welcome/history": answer])
            await model.refresh()
            let runs = PassPrewarmRuns.count
            let run = WelcomeRun(at: .history, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            #expect(await element(in: window) { $0 == history.foot.label } != nil, "\(poseName): the step never showed")
            let frames = FrameGaps()
            await SnapshotWindow.frames(60)
            let report = frames.stop()
            #expect(PassPrewarmRuns.count == runs + 1, "\(poseName): the prewarm ran \(PassPrewarmRuns.count - runs)×")
            #expect(report.droppedAfterFirst == 0, "\(poseName): \(report.droppedAfterFirst) dropped as the step prewarmed (longest \(report.longest.ms) ms)")
        }

        private func gone(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> Bool {
            var left = true
            await SnapshotWindow.frames(until: {
                left = AccessibilityTree.first(in: window, where: matches) != nil
                return !left
            }, limit: 600)
            return !left
        }

        private static func contract(_ path: String) throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/\(path)")
            return try String(contentsOf: file, encoding: .utf8)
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
