import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Signed out, Settings is reachable (ACTION-AUDIT SH7): the signed-out
    /// Library screen's bar has Settings, its one item, in every pose.
    @MainActor
    struct SignedOutSettingsTests {
        @Test func theSignedOutScreenHasSettingsOnItsBar() async throws {
            let signIn = AppScenes.bundledFallback.signIn
            let scene = try #require(signIn.scenes.first)
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedOut)
                let root = NavigationStack {
                    SignedOutScreen(signIn: signIn, scene: scene)
                }
                .environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { ToolbarItems.enabled("Settings", in: window) == true }, limit: 60), "\(pose.name): \(ToolbarItems.describe(window))")
                #expect(ToolbarItems.shown(in: window).count == 1, "\(pose.name): \(ToolbarItems.describe(window))")
            }
        }
    }
}
