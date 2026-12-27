import AuthenticationServices
import Core
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct SignInWindowTests {
        @Test(arguments: SnapshotWindow.all + [SnapshotWindow.iPhone])
        func aFoldKeepsTheBrowserAndLosingItFreesSignIn(_ start: SnapshotWindow.Pose) async throws {
            try await exercise(start, overlay: .otherWays)
        }

        @Test func theNoScenePromptCanChangeFormUnderTheBrowser() async throws {
            try await exercise(SnapshotWindow.tall, overlay: .signIn)
        }

        private func exercise(_ start: SnapshotWindow.Pose, overlay: SignInOverlay) async throws {
            let model = DemoServices.model(.signedOut)
            let overlays = OverlayPresenter<SignInOverlay>()
            let root = ShellView(initialTab: .library, overlays: overlays).environment(model)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(root, in: start, systemInsets: start.systemInsets)
            defer { window.isHidden = true }
            await SnapshotWindow.settle()
            if overlay == .otherWays {
                let line = await AccessibilityTree.element(in: window) { $0 == "Other ways to sign in" }
                try #require(line?.accessibilityActivate() == true)
            } else {
                overlays.open(.signIn)
            }
            let email = await AccessibilityTree.element(in: window) { $0 == "Continue with email" }
            try #require(email != nil)
            await SnapshotWindow.settle()

            // Stand in only for AuthenticationServices. Present a real UIKit
            // child on the anchor it was given, then remove it without answering.
            var answer: BrowserSheet.Completion?
            let page = UIViewController()
            let task = Task {
                await model.signIn(via: "code") { _ in
                    let url = URL(string: "https://example.com")!
                    return try await BrowserSheet.open(url, callback: .customScheme("test")) { session, completion in
                        answer = completion
                        guard let anchor = session.presentationContextProvider?.presentationAnchor(for: session) else { return false }
                        let parent = SnapshotWindow.presented(in: anchor) ?? anchor.rootViewController
                        parent?.present(page, animated: false)
                        return true
                    }
                }
            }
            defer { answer?(nil, nil) }
            try #require(await SnapshotWindow.frames(until: { page.viewIfLoaded?.window != nil }))
            let anchor = try #require(page.viewIfLoaded?.window)
            await SnapshotWindow.settle()

            // Every directed change, including the return to tall that puts
            // Other ways back on screen and the turn to wide that closes it.
            let poses = [
                SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide,
                SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.tall,
            ]
            for pose in poses {
                window.rootViewController?.additionalSafeAreaInsets = pose.systemInsets
                for changing in [window, anchor] {
                    changing.frame = CGRect(origin: .zero, size: pose.size)
                    changing.layoutIfNeeded()
                }
                let settled = await SnapshotWindow.frames(until: { overlays.pose == Pose(pose.size) && !overlays.isDismissing })
                #expect(settled, "The overlay never settled in \(pose.name)")
                #expect(page.viewIfLoaded?.window === anchor)
                #expect(model.isSigningIn)
            }
            page.dismiss(animated: false)
            let recovered = await SnapshotWindow.frames(until: { !model.isSigningIn })
            try #require(recovered)
            #expect(await task.value == false)
            #expect(window.isKeyWindow)
            #expect(model.signInError == nil)
            overlays.close()
            overlays.open(.otherWays)
            #expect(await SnapshotWindow.frames(until: {
                overlays.sheetTarget == .otherWays && SnapshotWindow.presentedView(in: window) != nil
            }))
        }
    }
}
