import AuthenticationServices
import Testing
@testable import tvseries

extension WindowSuites {
    /// The browser sign-in sheet answers every call: SwiftUI's view-bound
    /// session closed with its view (the open-wide popover, after a trip to Mail
    /// for the emailed code) and never answered, so `isSigningIn` stayed on and
    /// every sign-in button did nothing (16 Dec).
    @MainActor
    @Suite(.serialized, .timeLimit(.minutes(1)))
    struct BrowserSheetTests {
        private static let url = URL(string: "https://auth.example/authorize")!
        private static let back = URL(string: "https://www.example/sign-in/ios?code=1")!

        @Test func theCallbackAnswersItsURL() async throws {
            let sheet = Shown()
            let pending = Task { try await Self.open(sheet) }
            try await sheet.waitUntilUp()
            sheet.completion?(Self.back, nil)
            #expect(try await pending.value == Self.back)
        }

        @Test func aClosedSheetAnswersNil() async throws {
            let sheet = Shown()
            let pending = Task { try await Self.open(sheet) }
            try await sheet.waitUntilUp()
            sheet.completion?(nil, ASWebAuthenticationSessionError(.canceledLogin))
            #expect(try await pending.value == nil)
        }

        @Test func aLateCallbackCannotEndTheNextSignIn() async throws {
            let first = Shown()
            let pending = Task { try await Self.open(first) }
            try await first.waitUntilUp()
            first.completion?(nil, nil)
            #expect(try await pending.value == nil)

            let second = Shown()
            let retry = Task { try await Self.open(second) }
            try await second.waitUntilUp()
            first.completion?(Self.back, nil)
            await Task.yield()
            var replaced = false
            _ = try await BrowserSheet.open(Self.url, callback: .customScheme("test")) { _, _ in
                replaced = true
                return false
            }
            #expect(!replaced)
            second.completion?(Self.back, nil)
            #expect(try await retry.value == Self.back)
        }

        @Test func anotherErrorIsThrown() async throws {
            let sheet = Shown()
            let pending = Task { try await Self.open(sheet) }
            try await sheet.waitUntilUp()
            sheet.completion?(nil, ASWebAuthenticationSessionError(.presentationContextInvalid))
            await #expect(throws: ASWebAuthenticationSessionError.self) { try await pending.value }
        }

        /// A sheet the platform didn't put up answers at once, and the next
        /// call can put its own up.
        @Test func aSheetThatNeverWentUpAnswersNilAndFreesTheSlot() async throws {
            let refused = try await BrowserSheet.open(Self.url, callback: .customScheme("tvseries")) { _, _ in false }
            #expect(refused == nil)

            let sheet = Shown()
            let pending = Task { try await Self.open(sheet) }
            try await sheet.waitUntilUp()
            sheet.completion?(Self.back, nil)
            #expect(try await pending.value == Self.back)
        }

        @Test func aSecondCallWhileOneIsUpIsRefusedAndTheFirstStillAnswers() async throws {
            let first = Shown()
            let pending = Task { try await Self.open(first) }
            try await first.waitUntilUp()

            let second = Shown()
            #expect(try await Self.open(second) == nil, "a second call while one is up got an answer")
            #expect(second.completion == nil, "a second sheet went up over the first")

            first.completion?(nil, ASWebAuthenticationSessionError(.canceledLogin))
            #expect(try await pending.value == nil, "the first sheet's close didn't answer its call")
        }

        private static func open(_ sheet: Shown) async throws -> URL? {
            try await BrowserSheet.open(url, callback: .customScheme("tvseries")) { _, completion in
                sheet.completion = completion
                return true
            }
        }

        /// The completion handler a call gave the platform.
        @MainActor
        private final class Shown {
            var completion: BrowserSheet.Completion?

            func waitUntilUp() async throws {
                for _ in 0..<200 where completion == nil {
                    await Task.yield()
                }
                try #require(completion != nil, "the sheet never went up")
            }
        }
    }
}
