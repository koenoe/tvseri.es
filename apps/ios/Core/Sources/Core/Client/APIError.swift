import Foundation

/// Why an `/api/app/*` request gave no answer to draw.
public enum APIError: Error, Sendable, Equatable {
    /// The session is over: sign in again.
    case signedOut
    /// The auth server or Keychain gave no verdict; the session stays.
    case authUnavailable
    /// The API refused the token even after one refresh.
    case unauthorized
    /// 401 `IntegrityRequired`: the server enforces App Attest and this
    /// install has no app token it takes (an unsupported device, Apple's
    /// server away), even after one new try.
    case integrityRequired
    /// 404 `NotFound`: no such series, season or episode; drop what was kept.
    case notFound
    /// 426: this build is under the server's minimum; show "Update tvseri.es".
    case upgradeRequired
    /// 503, with how long to wait when the server said (`Retry-After`).
    case serviceUnavailable(retryAfter: Duration?)
    /// 502 `Saved`: a write saved, then its answer's read failed. Read
    /// again; never take the write back.
    case savedUnread
    /// 409 `SyncRunning`: a sync of the service is going already (a
    /// manual-sync service's Sync now finds it on the card).
    case syncRunning
    /// 429 `SyncTooSoon`: a manual-sync service synced moments ago. When it
    /// may go again, as the server said (`retryAt`).
    case syncTooSoon(retryAt: Date?)
    /// Any other status the client doesn't handle.
    case unexpectedStatus(Int)
    /// The request never got an answer (offline, timeout, TLS).
    case transport(URLError.Code)
    /// Its JSON body didn't encode, so it was never sent (an empty body
    /// would have read as a different write).
    case unencodableBody

    init(_ error: AuthError) {
        switch error {
        case .signedOut: self = .signedOut
        case .unavailable: self = .authUnavailable
        }
    }
}
