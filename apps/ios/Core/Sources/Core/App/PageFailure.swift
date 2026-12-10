import Foundation

/// Why a page has nothing to draw: the web's split between its not-found
/// view and its data-down page (`resolveEntityRoute`), for every page drawn
/// from one answer (a series, a person, a landing).
public enum PageFailure: Sendable, Equatable {
    /// No such thing (or it's gone): nothing to try again.
    case notFound
    /// No answer now; Try again.
    case unavailable
}
