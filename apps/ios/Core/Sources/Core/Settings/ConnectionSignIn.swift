import Foundation
import Observation

/// Connecting a service in the app: the extension's hand-over, made here.
/// The service's sign-in opens in the app's web view, and only when the
/// member presses Done is the session read and handed to the server, by
/// the member's own token, as the extension sends only on Continue: a
/// service sets its session cookie before its profile picker, so a link
/// made any earlier could read the wrong profile. The view draws the stage;
/// the order of things lives here, under test.
@MainActor
@Observable
public final class ConnectionSignIn {
    public enum Stage: Equatable, Sendable {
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
        /// The session ended under the link
        case failed(LoadError)
    }

    /// The service's whole jar, read when Done is pressed.
    public typealias Jar = @MainActor () async -> [ConnectionCookie]

    public let service: String
    public let signIn: ConnectionCard.SignIn
    /// A link whose request got no answer
    private let unreachable: String
    public private(set) var stage: Stage = .signingIn
    public private(set) var outcome: Outcome?

    public init(service: String, signIn: ConnectionCard.SignIn, unreachable: String) {
        self.service = service
        self.signIn = signIn
        self.unreachable = unreachable
    }

    /// Done can be pressed: nothing is being linked and nothing ended.
    public var canFinish: Bool {
        outcome == nil && stage != .linking
    }

    /// Done: the jar is read now and only now, and the service's session in
    /// it is linked. No session yet says so and leaves the page open.
    /// Returns a link the server made though the member closed the page
    /// meanwhile: the place under it has to show it.
    @discardableResult
    public func finish(model: AppModel, jar: Jar) async -> Outcome? {
        guard canFinish else { return nil }
        stage = .linking
        let session = ConnectionCookie.session(of: await jar(), domain: signIn.cookieDomain, sessionCookie: signIn.sessionCookie)
        guard outcome == nil else { return nil }
        guard let session else {
            stage = .refused(signIn.words.notSignedIn)
            return nil
        }
        do {
            let reply = try await model.linkConnection(service, cookies: session)
            guard outcome == nil else { return reply.ok ? .linked(profile: reply.profile) : nil }
            if reply.ok {
                outcome = .linked(profile: reply.profile)
            } else {
                stage = .refused(reply.notice ?? unreachable)
            }
        } catch {
            guard outcome == nil else { return nil }
            if error.endedSession {
                outcome = .failed(error)
            } else {
                stage = .refused(unreachable)
            }
        }
        return nil
    }

    /// The member closed the sign-in, its page's data with it. A link
    /// already on its way still lands (`finish` says so).
    public func cancel() {
        guard outcome == nil else { return }
        outcome = .cancelled
    }
}
