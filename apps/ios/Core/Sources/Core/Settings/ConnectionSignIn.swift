import Foundation
import Observation

/// Connecting a service in the app: the extension's hand-over, made here.
/// Connect mints a code, the service's sign-in opens in the app's web view,
/// and only when the member presses Done is the session read and handed to
/// the server with the code, as the extension sends only on Continue: a
/// service sets its session cookie before its profile picker, so a link
/// made any earlier could read the wrong profile. The view draws the stage;
/// the order of things lives here, under test.
@MainActor
@Observable
public final class ConnectionSignIn {
    public enum Stage: Equatable, Sendable {
        /// The code is on its way; the page can't open yet
        case minting
        /// The page is open; Done reads it
        case signingIn
        /// Done read a session; it is being linked
        case linking
        /// Not linked: why, in the server's words; Done tries again
        case refused(String)
    }

    /// Why the sign-in closed.
    public enum Outcome: Equatable, Sendable {
        case linked(profile: String?)
        /// The member closed it before a link
        case cancelled
        /// No code to sign in with, or the session ended under the link
        case failed(LoadError)
    }

    /// The service's whole jar, read when Done is pressed.
    public typealias Jar = @MainActor () async -> [ConnectionCookie]

    public let service: String
    public private(set) var stage: Stage = .minting
    public private(set) var code: ConnectionLinkCode?
    public private(set) var outcome: Outcome?

    public init(service: String) {
        self.service = service
    }

    /// What the page needs; nil until the code came.
    public var signIn: ConnectionLinkCode.SignIn? { code?.signIn }

    /// Done can be pressed: the page is open and nothing is being linked.
    public var canFinish: Bool {
        switch stage {
        case .signingIn, .refused: outcome == nil
        case .minting, .linking: false
        }
    }

    /// Mints the code the link is made with, once. A refused mint or a
    /// failed request ends the sign-in before anything opened.
    public func start(model: AppModel) async {
        guard outcome == nil, code == nil else { return }
        do {
            code = try await model.connectionLinkCode(service)
            stage = .signingIn
        } catch {
            outcome = .failed(error)
        }
    }

    /// Done: the jar is read now and only now, and the service's session in
    /// it is linked. No session yet says so and leaves the page open; a code
    /// that ran out or was spent is minted again first.
    public func finish(model: AppModel, jar: Jar, now: Date = .now) async {
        guard canFinish, let current = code else { return }
        let words = current.signIn.words
        stage = .linking
        let session = ConnectionCookie.session(of: await jar(), domain: current.signIn.cookieDomain, sessionCookie: current.signIn.sessionCookie)
        guard outcome == nil else { return }
        guard let session else {
            stage = .refused(words.notSignedIn)
            return
        }
        do {
            let usable = try await usableCode(current, model: model, now: now)
            let reply = try await model.linkConnection(service, code: usable.code, cookies: session)
            guard outcome == nil else { return }
            if reply.ok {
                outcome = .linked(profile: reply.profile)
            } else {
                spent = reply.spent
                stage = .refused(reply.notice ?? words.unreachable)
            }
        } catch {
            guard outcome == nil else { return }
            if error.endedSession {
                outcome = .failed(error)
            } else {
                stage = .refused(words.unreachable)
            }
        }
    }

    /// The member closed the sign-in before a link: the code stops working
    /// at once (awaited, so nothing links to it later).
    public func cancel(model: AppModel) async {
        guard outcome == nil else { return }
        outcome = .cancelled
        if let code { await model.cancelConnectionLinkCode(code.code) }
    }

    /// The last refusal said the code can't link again.
    private var spent = false

    /// The code to link with: the one held, or a new one when it ran out or
    /// was spent (the page stays as it is).
    private func usableCode(_ current: ConnectionLinkCode, model: AppModel, now: Date) async throws(LoadError) -> ConnectionLinkCode {
        guard spent || current.hasExpired(at: now) else { return current }
        let next = try await model.connectionLinkCode(service)
        code = next
        spent = false
        return next
    }
}
