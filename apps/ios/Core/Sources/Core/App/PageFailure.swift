import Foundation

/// Why a page has nothing to draw: the web's split between its not-found
/// view and its data-down page (`resolveEntityRoute`), and its offline one
/// (`AppErrorView`), for every page drawn from one answer (Home, a series, a
/// person, a landing).
public enum PageFailure: Sendable, Equatable {
    /// No such thing (or it's gone): nothing to try again.
    case notFound
    /// The phone has no connection: the page tries again once it's back.
    case offline
    /// No answer now; Try again.
    case unavailable

    /// `connected`: whether the system has a path to the internet, asked
    /// only for a failure that can mean either.
    public init(_ error: LoadError, connected: @autoclosure () -> Bool = Connection.isUsable) {
        self = switch error {
        case .api(.notFound): .notFound
        case _ where error.isOffline: .offline
        case _ where error.gotNoAnswer && !connected(): .offline
        default: .unavailable
        }
    }
}
