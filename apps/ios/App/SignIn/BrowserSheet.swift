import AuthenticationServices
import UIKit

/// The auth server's pages in the system browser sheet
/// (`ASWebAuthenticationSession`) as an async call: the callback URL, `nil`
/// when the member closed it, or the platform's error. Held here, not by a
/// view: SwiftUI's `webAuthenticationSession` belonged to the view that
/// asked, and when that view went (the open-wide popover, on a trip to Mail
/// for the emailed code) the sheet closed and the call never answered, so
/// every sign-in button stayed disabled (16 Dec). One sheet at a time, as
/// `AuthorizationSheet`.
///
/// A call answers once its sheet has left the screen. The platform answers
/// as the sheet starts to leave, and what asked then closes its own sheet
/// under it: UIKit dropped that dismissal's end, and the shell's overlays
/// waited for it for good, so nothing opened again (an iPhone, 20 Dec).
@MainActor
enum BrowserSheet {
    /// The platform's answer, as its completion handler gives it.
    typealias Completion = @Sendable (URL?, (any Error)?) -> Void

    /// The session up, kept alive until its completion handler has run.
    private static var inFlight: ASWebAuthenticationSession?
    /// A call is waiting for its sheet's answer.
    private static var waiting = false

    /// `start` puts the sheet up and says whether it did (tests stand in for
    /// the platform and keep the completion handler).
    static func open(
        _ url: URL,
        callback: ASWebAuthenticationSession.Callback,
        start: @MainActor (URL, ASWebAuthenticationSession.Callback, @escaping Completion) -> Bool = BrowserSheet.start
    ) async throws -> URL? {
        // Refused, as a closed sheet: the member is already answering one.
        guard !waiting else { return nil }
        waiting = true
        defer { waiting = false }
        let host = UIApplication.shared.activeKeyWindow?.topController
        return try await withCheckedThrowingContinuation { continuation in
            let answer = Answer(continuation)
            let started = start(url, callback) { url, error in
                Task { @MainActor in
                    inFlight = nil
                    await leaves(host)
                    answer.resume(url: url, error: error)
                }
            }
            if !started {
                inFlight = nil
                answer.resume(url: nil, error: nil)
            }
        }
    }

    /// Waits for the sheet over `host` to go. The end of a dismissal that
    /// isn't ours can't be observed, so it's looked for every frame, for 2 s
    /// at most.
    private static func leaves(_ host: UIViewController?) async {
        for _ in 0..<120 where host?.presentedViewController != nil {
            try? await Task.sleep(for: .milliseconds(16))
        }
    }

    /// The platform's sheet, in a private session: no cookies shared with
    /// Safari, nothing to ask the member about, nothing left on sign-out.
    static func start(
        _ url: URL,
        callback: ASWebAuthenticationSession.Callback,
        completion: @escaping Completion
    ) -> Bool {
        let session = ASWebAuthenticationSession(url: url, callback: callback, completionHandler: completion)
        session.prefersEphemeralWebBrowserSession = true
        session.presentationContextProvider = WindowAnchor.shared
        inFlight = session
        return session.start()
    }

    /// The call's continuation, resumed once: a closed sheet answers `nil`,
    /// a sheet that never went up too.
    @MainActor
    private final class Answer {
        private var continuation: CheckedContinuation<URL?, any Error>?

        init(_ continuation: CheckedContinuation<URL?, any Error>) {
            self.continuation = continuation
        }

        func resume(url: URL?, error: (any Error)?) {
            guard let continuation else { return }
            self.continuation = nil
            if let url {
                continuation.resume(returning: url)
            } else if let error, (error as? ASWebAuthenticationSessionError)?.code != .canceledLogin {
                continuation.resume(throwing: error)
            } else {
                continuation.resume(returning: nil)
            }
        }
    }
}

/// The key window, where both of the platform's sign-in sheets go up
/// (`AuthorizationSheet`, `BrowserSheet`), whichever view asked.
final class WindowAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = WindowAnchor()

    nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        MainActor.assumeIsolated { Self.keyWindow() }
    }

    @MainActor
    static func keyWindow() -> ASPresentationAnchor {
        if let key = UIApplication.shared.activeKeyWindow {
            return key
        }
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
            preconditionFailure("A sign-in sheet asked with no window scene")
        }
        return ASPresentationAnchor(windowScene: scene)
    }
}
