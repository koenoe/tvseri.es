import AuthenticationServices
import SwiftUI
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
        @Test func anEmptyAnchorLetsTouchesReachTheApp() async throws {
            let source = try SnapshotWindow.show(Color.black, in: SnapshotWindow.closed)
            defer { source.isHidden = true }
            let button = UIButton(frame: CGRect(x: 50, y: 100, width: 100, height: 60))
            source.addSubview(button)
            let sheet = Shown()
            let pending = Task {
                try await AuthorizationSheet.perform([Self.request()]) { controller in
                    sheet.controller = controller
                    sheet.anchor = controller.presentationContextProvider?.presentationAnchor(for: controller)
                }
            }
            defer { sheet.cancel() }
            try #require(await SnapshotWindow.frames(until: { sheet.anchor?.isKeyWindow == true }))
            let anchor = try #require(sheet.anchor)
            let point = CGPoint(x: button.frame.midX, y: button.frame.midY)
            let hit = anchor.hitTest(anchor.convert(point, from: source), with: nil) ?? source.hitTest(point, with: nil)
            #expect(hit === button)
            sheet.cancel()
            #expect(try await pending.value == nil)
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

            first.cancel()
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
            sheet.cancel()
            #expect(try await pending.value == nil)
        }

        /// The controller a call put up, as the platform got it.
        @MainActor
        private final class Shown {
            var controller: ASAuthorizationController?
            var anchor: UIWindow?

            func cancel() {
                guard let controller else { return }
                controller.delegate?.authorizationController?(controller: controller, didCompleteWithError: ASAuthorizationError(.canceled))
            }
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
