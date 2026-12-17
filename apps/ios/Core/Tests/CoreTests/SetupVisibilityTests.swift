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
}
