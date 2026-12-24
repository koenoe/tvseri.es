import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What the welcome's steps hold to while the member moves between them.
    @MainActor
    struct WelcomeStepRulesTests {
        /// Continue moves on while the new username is still being saved, and
        /// Back shows it as the member's. Refused then, the step is back on
        /// the name the server has: the refused one was shown as saved, and
        /// Continue kept it as chosen
        @Test func aUsernameRefusedAfterBackIsNotShownAsSaved() async throws {
            let gate = DemoGate(["/api/app/me"])
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log, gates: [gate], failures: ["PUT /api/app/me": 500]))
            await gate.open()
            await model.refresh()
            let old = try #require(model.me?.username)
            let window = try await show(.username, model)
            defer { window.isHidden = true }
            let saved = { (name: String) in "Your profile is at tvseri.es/u/\(name)" }
            #expect(await element(in: window) { $0 == saved(old) } != nil, "not on \(old)")

            let welcome = try JSONDecoder().decode(Welcome.self, from: Data(DemoWelcomeData.welcome.utf8))
            let new = try #require(welcome.username.alternatives.first)
            try await press(welcome.username.another, in: window)
            #expect(await element(in: window) { $0.contains(new) && $0.contains("available") } != nil, "\(new) wasn't checked")
            await gate.close()
            let sent = { log.all.filter { $0.hasPrefix("/api/app/me") && $0 != "/api/app/me/username-check" }.count }
            let before = sent()
            // On its way, the same name again only moves on: one save, and
            // nothing kept as chosen
            for _ in 0..<2 {
                try await press(welcome.actions.continue, in: window)
                _ = await SnapshotWindow.settle()
                try await press(welcome.actions.back, in: window)
                #expect(await element(in: window) { $0 == saved(new) } != nil, "Back doesn't show the name on its way")
            }
            #expect(sent() == before + 1, "\(log.all.suffix(6))")

            await gate.open()
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == saved(new) } == nil }, limit: 300), "\(new) was refused and still reads as saved")
            #expect(await element(in: window) { $0 == saved(old) } != nil, "the step isn't back on \(old)")
        }

        // MARK: Helpers

        private func show(_ part: SetupPart, _ model: AppModel) async throws -> UIWindow {
            if model.me == nil { await model.refresh() }
            AccessibilityTree.enable()
            return try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: part, model: model), onClose: {}).environment(model),
                in: SnapshotWindow.closed
            )
        }

        private func press(_ label: String, in window: UIWindow) async throws {
            let found = try #require(await element(in: window) { $0 == label }, "no \(label)")
            #expect(ToolbarItems.press(found, in: window), "\(label) can't be pressed")
            _ = await SnapshotWindow.frames(20)
        }

        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }
    }
}
