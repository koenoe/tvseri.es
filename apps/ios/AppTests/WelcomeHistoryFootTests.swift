import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct WelcomeHistoryFootTests {
        @Test func waitingForHistoryKeepsTheSkeletonFoot() async throws {
            let gate = DemoGate(["/api/app/welcome/history"])
            SnapshotFrames.clearMounted()
            let stage = try await WelcomeWindow(at: .history, in: SnapshotWindow.tall, gates: [gate])
            defer { stage.hide() }
            let actions = try #require(stage.run.session.welcome?.actions)
            #expect(stage.run.settings.welcomeHistory == nil)
            #expect(WelcomeWindow.mounted("welcome-skeleton-primary"))
            #expect(AccessibilityTree.element(labelled: actions.doneForNow, in: stage.window) == nil)
            await gate.open()
            try #require(await SnapshotWindow.frames(until: { stage.run.settings.welcomeHistory != nil }))
            let label = try #require(stage.run.settings.welcomeHistory?.foot.label)
            #expect(await AccessibilityTree.element(in: stage.window) { $0 == label } != nil)
        }
    }
}
