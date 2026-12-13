import Foundation
import Observation

/// What a web view's page gave when it was read for the service's session.
public enum ConnectionSessionRead: Equatable, Sendable {
    /// Every cookie of the jar: only the service's own go on
    case cookies([ConnectionCookie])
    case storage(ConnectionStorage)
    /// A storage sign-in that couldn't be read, and why
    case failed(StorageFailure)
}

/// Connecting a service in the app. Connect mints a code, the service's
/// sign-in page opens in the app's web view, and the session it collects is
/// handed to the server with the code: the extension's hand-over, made here.
/// The view reads the web view and draws the stage; the order of things
/// lives here, under test. A manual-sync service's Sync now is the same
/// hand-over, its code minted to run the sync.
@MainActor
@Observable
public final class ConnectionSignIn {
    /// Why a sign-in isn't linked.
    public enum Notice: Equatable, Sendable {
        /// The server's own words (a refused link)
        case words(String)
        /// The page holds no session of the service: the member isn't
        /// signed in yet
        case notSignedIn
        case storage(StorageFailure)
        /// The link's request itself got no answer
        case unreachable
    }

    public enum Stage: Equatable, Sendable {
        /// A code is being minted; the page can't open yet
        case minting
        /// The page is open, waiting for the member to sign in
        case signingIn
        /// A session was found and is being linked
        case linking
        /// Not linked: why, then Try again
        case refused(Notice)
    }

    /// Why the sign-in page closed.
    public enum Outcome: Equatable, Sendable {
        case linked(profile: String?)
        /// The member backed out
        case cancelled
        /// No code to link with, or the session ended under the link: the
        /// card and its toast say it
        case failed(LoadError)
    }

    /// The view's read of its page: a session, a storage read that failed,
    /// or nil while there's nothing yet.
    public typealias Reader = @MainActor () async -> ConnectionSessionRead?

    public let service: String
    public let name: String
    public let site: String
    /// A manual-sync service's Sync now: the link runs the sync, from this
    /// How far back; nil for a link alone.
    public let scope: ConnectionScope?
    public private(set) var stage: Stage = .minting
    public private(set) var code: ConnectionLinkCode?
    public private(set) var outcome: Outcome?
    /// The web view's own user agent: the sync reads as the session's browser
    public var userAgent: String?
    /// The last refusal's reason: a refused code starts over with a new one
    private var refusal: ConnectionLinkRefusal.Reason?

    public init(card: ConnectionCard, scope: ConnectionScope? = nil) {
        service = card.id
        name = card.name
        site = card.site
        self.scope = scope
    }

    /// Sync now, not Connect: the page's words and the toast's are the sync's
    public var isSync: Bool { scope != nil }


    /// The page the member signs in on, once a code says so.
    public var url: URL? {
        code?.signIn.url
    }

    /// Mints the code the link is made with. A mint refused (409, 429) or a
    /// failed request ends the sign-in: nothing was opened.
    public func start(model: AppModel) async {
        // Once: a form that shows the page again (a fold) asks a second time
        guard outcome == nil, code == nil else { return }
        do {
            code = try await model.connectionLinkCode(service, sync: scope)
            stage = .signingIn
        } catch {
            outcome = .failed(error)
        }
    }

    /// The page was read (`reader`): with the service's session in it, the
    /// link is made. Nothing found is said only when the member pressed Done
    /// (`pressed`), never while they may still be signing in; a storage read
    /// that failed waits the same way (the profile picker may still be up).
    public func look(model: AppModel, reader: Reader, pressed: Bool) async {
        guard outcome == nil, stage == .signingIn, let code else { return }
        let read = await reader()
        // A storage read can take seconds: Done under the loop's own read, or
        // a link either began meanwhile. Whichever got ahead decides.
        guard outcome == nil, stage == .signingIn else { return }
        guard let read else {
            if pressed { stage = .refused(.notSignedIn) }
            return
        }
        switch (read, code.signIn.reading) {
        case let (.cookies(jar), .cookies(domain, session)):
            guard let own = ConnectionSession.cookies(jar, domain: domain, session: session) else {
                if pressed { stage = .refused(.notSignedIn) }
                return
            }
            await link(model, code: code, cookies: own, storage: nil)
        case let (.storage(storage), .storage):
            await link(model, code: code, cookies: [], storage: storage)
        case let (.failed(failure), .storage):
            if pressed { stage = .refused(.storage(failure)) }
        // A reading the code didn't ask for is a page gone elsewhere: nothing is sent
        default:
            break
        }
    }

    /// Try again after a refusal: a code that ran out, or was refused as one,
    /// is minted anew with the page staying as it is; then the page is read once.
    public func retry(model: AppModel, reader: Reader, now: Date = .now) async {
        guard outcome == nil, case .refused = stage else { return }
        let ranOut = code.map { now >= Date(epochMs: $0.expiresAt) } ?? true
        if ranOut || refusal == .badCode {
            do {
                code = try await model.connectionLinkCode(service, sync: scope)
            } catch {
                outcome = .failed(error)
                return
            }
        }
        stage = .signingIn
        await look(model: model, reader: reader, pressed: true)
    }

    /// The member backed out. The page closes at once; the code is left
    /// unspent, and forgotten as best it can be.
    public func cancel(model: AppModel) {
        guard outcome == nil else { return }
        outcome = .cancelled
        if let code {
            let forgotten = code.code
            Task { await model.cancelConnectionLinkCode(forgotten) }
        }
    }

    /// A storage read's own reasons, in the server's words as the code
    /// brought them. Nil for what only the app can see (the page isn't the
    /// service's), which it words itself.
    public func words(for failure: StorageFailure) -> String? {
        guard case let .storage(storage)? = code?.signIn.reading else { return nil }
        return switch failure {
        case .noProfile: storage.read.failed.noProfile
        case .signedOut: storage.read.failed.signedOut
        case .testReadFailed: storage.read.failed.testReadFailed
        case .siteNotLoaded: nil
        }
    }

    /// A mint's refusals that end the sign-in quietly: the card shows the
    /// sync that's going already, or says when it may go again.
    public var failedQuietly: Bool {
        switch outcome {
        case .failed(.api(.syncRunning)), .failed(.api(.syncTooSoon)): true
        default: false
        }
    }

    private func link(
        _ model: AppModel,
        code: ConnectionLinkCode,
        cookies: [ConnectionCookie],
        storage: ConnectionStorage?,
    ) async {
        stage = .linking
        do {
            switch try await model.linkConnection(service, code: code.code, cookies: cookies, storage: storage, userAgent: userAgent) {
            case let .linked(profile):
                outcome = .linked(profile: profile)
            case let .refused(refused):
                refusal = refused.reason
                stage = .refused(.words(refused.notice))
            }
        } catch {
            // An ended session is the app's to say (its toast asks to sign in)
            if error.endedSession {
                outcome = .failed(error)
            } else {
                stage = .refused(.unreachable)
            }
        }
    }
}
