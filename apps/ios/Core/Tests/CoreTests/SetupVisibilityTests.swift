@testable import Core
import Foundation
import Testing

/// Finish setting up shows exactly when the server's answer carries
/// `setup`.
@MainActor
struct SetupVisibilityTests {
    private static func homeMe(setup: Bool) throws -> HomeMe {
        var me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        let welcome = try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
        me.setup = setup ? welcome.setup : nil
        return me
    }

    @Test func theRowFollowsTheServersAnswer() throws {
        let viewer = HomeViewer(defaults: UserDefaults(suiteName: "SetupVisibility.\(UUID())")!)
        viewer.apply(try Self.homeMe(setup: true))
        #expect(viewer.answer?.setup != nil)
        #expect(viewer.slotHint.hasSetup)
        viewer.apply(try Self.homeMe(setup: false))
        #expect(viewer.answer?.setup == nil)
        #expect(!viewer.slotHint.hasSetup)
    }

    enum SignOut: CaseIterable, Sendable {
        /// While the Undo's write is out.
        case duringTheUndo
        /// The toast's Undo, tapped once the session is over.
        case beforeTheUndo
    }

    /// Undo of a closed card meets a sign-out: the next account's card shows.
    @Test(arguments: SignOut.allCases)
    func anUndoThatMeetsASignOutLeavesTheNextAccountsCardOpen(_ end: SignOut) async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/me/welcome" { await gate.wait() }
        }

        switch end {
        case .duringTheUndo:
            let undo = Task { await model.stampSetupClosed(false) }
            await gate.waitUntilEntered()
            await model.endSession()
            await gate.release()
            _ = await undo.value
        case .beforeTheUndo:
            await model.endSession()
            _ = await model.stampSetupClosed(false)
        }

        #expect(!model.setupClosed)
    }
}
