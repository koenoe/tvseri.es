@testable import Core
import Foundation
import Testing

/// Finish setting up shows exactly when the server's answer carries
/// `setup`; the app's only change to it mirrors a dismissal the server
/// already confirmed (`AppModel.dismissWelcome`).
@MainActor
struct SetupVisibilityTests {
    private static func homeMe(setup: Bool) throws -> HomeMe {
        var me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        let welcome = try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
        me.setup = setup ? welcome.setup : nil
        return me
    }

    private func makeModel(dismiss status: Int) async throws -> AppModel {
        let h = Harness()
        try await h.signIn()
        let stamped = Data(#"{"dismissed":true,"usernameChosen":false,"welcomeSeen":true}"#.utf8)
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/welcome" ? (status, [:], status == 200 ? stamped : Data()) : (404, [:], Data())
        }
        return h.model()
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

    @Test func aRefusedDismissalKeepsTheRow() async throws {
        let model = try await makeModel(dismiss: 500)
        model.homeViewer.apply(try Self.homeMe(setup: true))

        #expect(await model.dismissWelcome() == false)
        #expect(model.homeViewer.answer?.setup != nil)
    }

    @Test func aConfirmedDismissalHidesTheRowAtOnce() async throws {
        let model = try await makeModel(dismiss: 200)
        model.homeViewer.apply(try Self.homeMe(setup: true))

        #expect(await model.dismissWelcome())
        #expect(model.homeViewer.answer?.setup == nil)
        #expect(!model.homeViewer.slotHint.hasSetup)
    }
}
