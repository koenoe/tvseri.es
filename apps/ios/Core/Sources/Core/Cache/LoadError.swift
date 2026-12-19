import Foundation

/// Why a screen has no fresh answer. Its stored snapshot, if any, still paints.
public enum LoadError: Error, Sendable, Equatable {
    case api(APIError)
    /// The server's answer didn't match this build's model.
    case undecodable

    /// The load was called off (its view went away, or a fresher load
    /// replaced it): not a failure, so it never becomes a page's error.
    public var isCancellation: Bool { self == .api(.transport(.cancelled)) }

    /// The session ended under it: a write asks to sign in (the web's
    /// `unauthenticated`), never "Couldn't save".
    public var endedSession: Bool { self == .api(.signedOut) }

    /// The device had no working network connection when the request ran.
    public var isOffline: Bool {
        guard case let .api(.transport(code)) = self else { return false }
        return code == .notConnectedToInternet
            || code == .networkConnectionLost
            || code == .dataNotAllowed
            || code == .internationalRoamingOff
    }

    /// The request went out and nothing came back: a server that's away, or
    /// a connection that carries nothing (`PageFailure`).
    var gotNoAnswer: Bool {
        guard case let .api(.transport(code)) = self else { return false }
        return code == .timedOut
            || code == .cannotFindHost
            || code == .cannotConnectToHost
            || code == .dnsLookupFailed
    }
}
