import AuthenticationServices
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A new account's welcome, by the way it really opens: Sign in's sheet
    /// of the other ways, the web page over it, the session, the cover. The
    /// cover used to open over that sheet still sliding away, which called
    /// its first load off, and "couldn't be loaded" flashed (owner, 27 Dec).
    @MainActor
    struct WelcomeAfterSignInTests {
        /// The poses whose sign-in is a system sheet, with an account that is
        /// known while the sheet leaves, and after.
        @Test(arguments: [SnapshotWindow.tall, SnapshotWindow.iPhone], [150, 400])
        func theWelcomeOpensOnceSignInHasGone(_ pose: SnapshotWindow.Pose, _ latency: Int) async throws {
            let created = Date.now.ISO8601Format(.init(includingFractionalSeconds: true))
            let model = AppModel(services: DemoServices.services(.signedOut, latency: .milliseconds(latency), answers: [
                "/token": #"{"access_token":"demo","refresh_token":"demo","expires_in":2592000,"token_type":"Bearer"}"#,
                "/api/app/me": #"{"createdAt":"\#(created)","email":"alex@example.com","id":"01STUBALEX0000000000000000","name":"Alex Example","region":"GB","username":"alex","welcomeSeen":false}"#,
            ]))
            let overlays = OverlayPresenter<SignInOverlay>()
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(
                ShellView(initialTab: .library, overlays: overlays).environment(model),
                in: pose,
                systemInsets: pose.systemInsets
            )
            defer { window.isHidden = true }
            await SnapshotWindow.settle()
            overlays.open(.otherWays)
            try #require(await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == "Continue with email" } != nil }))
            await SnapshotWindow.settle()

            let browser = PresentedBrowser()
            let signIn = Task { await model.signIn(via: "code") { try await browser.open($0) } }
            try await browser.waitForPage()
            // The answer comes first, then the page slides away
            browser.succeed()
            browser.page.dismiss(animated: true)

            var failed = 0
            var openedOverSignIn = false
            let start = await SnapshotWindow.frames(until: {
                if AccessibilityTree.first(in: window, where: { $0 == model.config.welcome.failed }) != nil { failed += 1 }
                if AccessibilityTree.first(in: window, where: { $0 == model.config.welcome.later }) != nil, overlays.isDismissing { openedOverSignIn = true }
                return AccessibilityTree.first(in: window) { $0 == "Start" } != nil
            }, limit: 600)
            #expect(await signIn.value)
            #expect(start, "\(pose.name): the welcome never opened")
            #expect(!openedOverSignIn, "\(pose.name): the welcome opened over Sign in still leaving")
            #expect(failed == 0, "\(pose.name): \"\(model.config.welcome.failed)\" showed for \(failed) frames")

            // The Library's Sign in is gone: the welcome leaves for Home, not
            // for the new account's empty profile (owner, 30 Dec)
            let later = try #require(AccessibilityTree.first(in: window) { $0 == model.config.welcome.later })
            #expect(later.accessibilityActivate())
            #expect(
                await SnapshotWindow.frames(until: { ShellTabs.selected(in: window) == "Home" }, limit: 240),
                "\(pose.name): the welcome left for \(ShellTabs.selected(in: window) ?? "no tab")"
            )
        }
    }
}
