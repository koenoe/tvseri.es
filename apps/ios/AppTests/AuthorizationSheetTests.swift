import AuthenticationServices
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The system's authorization sheet, one at a time: a second call while one
    /// is up (a second tap on Apple's button before the first sheet answered)
    /// put its sheet in the one slot and released the first, whose call never
    /// answered, so sign-in hung (15 Dec).
    @MainActor
    @Suite(.serialized, .timeLimit(.minutes(1)))
    struct AuthorizationSheetTests {
        @Test func losingThePlatformSheetWithoutADelegateAnswerAllowsAnotherRequest() async throws {
            let page = UIViewController()
            let first = Shown()
            let pending = Task {
                try await AuthorizationSheet.perform([Self.request()]) { controller in
                    first.controller = controller
                    let anchor = controller.presentationContextProvider?.presentationAnchor(for: controller)
                    anchor?.rootViewController?.present(page, animated: false)
                }
            }
            defer {
                if let controller = first.controller {
                    controller.delegate?.authorizationController?(controller: controller, didCompleteWithError: ASAuthorizationError(.canceled))
                }
            }
            try #require(await SnapshotWindow.frames(until: { page.viewIfLoaded?.window != nil }))
            page.dismiss(animated: false)
            try #require(await SnapshotWindow.frames(until: { first.controller?.delegate == nil }))
            #expect(try await pending.value == nil)
            try await openAndClose()
        }

        @Test func aSecondCallWhileOneIsUpIsRefusedAndTheFirstStillAnswers() async throws {
            let first = Shown()
            let pending = Task { try await AuthorizationSheet.perform([Self.request()]) { first.controller = $0 } }
            let up = await Self.until { first.controller != nil }
            try #require(up, "the first sheet never went up")

            var second = false
            let refused = try await AuthorizationSheet.perform([Self.request()]) { _ in second = true }
            #expect(refused == nil, "a second call while one is up got an answer")
            #expect(!second, "a second sheet went up over the first")

            let controller = try #require(first.controller)
            controller.delegate?.authorizationController?(controller: controller, didCompleteWithError: ASAuthorizationError(.canceled))
            #expect(try await pending.value == nil, "the first sheet's close didn't answer its call")
        }

        /// Once the sheet up has answered, the next call puts its own up.
        @Test func aCallAfterTheSheetAnsweredPutsItsOwnUp() async throws {
            try await openAndClose()
            try await openAndClose()
        }

        private func openAndClose() async throws {
            let sheet = Shown()
            let pending = Task { try await AuthorizationSheet.perform([Self.request()]) { sheet.controller = $0 } }
            let up = await Self.until { sheet.controller != nil }
            try #require(up, "the sheet never went up")
            let shown = try #require(sheet.controller)
            shown.delegate?.authorizationController?(controller: shown, didCompleteWithError: ASAuthorizationError(.canceled))
            #expect(try await pending.value == nil)
        }

        /// The controller a call put up, as the platform got it.
        @MainActor
        private final class Shown {
            var controller: ASAuthorizationController?
        }

        private static func request() -> ASAuthorizationRequest {
            ASAuthorizationAppleIDProvider().createRequest()
        }

        private static func until(_ done: () -> Bool) async -> Bool {
            for _ in 0..<200 where !done() {
                await Task.yield()
            }
            return done()
        }
    }
}
