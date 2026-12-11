import Foundation

/// The server's attest routes (`/api/app/attest/*`).
public protocol IntegrityServing: Sendable {
    /// A one-time challenge, live for 10 minutes.
    func challenge() async throws(IntegrityServerFailure) -> String
    /// A new key's attestation over the challenge, for the first app token.
    func verify(keyId: String, attestation: Data, challenge: String) async throws(IntegrityServerFailure) -> AppToken
    /// An assertion by the attested key over the challenge, for a new app token.
    func refresh(keyId: String, assertion: Data, challenge: String) async throws(IntegrityServerFailure) -> AppToken
}

/// Why the attest routes gave no token.
public enum IntegrityServerFailure: Error, Sendable, Equatable {
    /// 401 `IntegrityRefused`: the server won't take this key; make a new one.
    case refused
    /// No answer, or any other: keep the key and try later.
    case unavailable
}

/// The server's app token and how long it lives, in seconds from now.
public struct AppToken: Decodable, Sendable, Equatable {
    public var token: String
    public var expiresIn: TimeInterval

    public init(token: String, expiresIn: TimeInterval) {
        self.token = token
        self.expiresIn = expiresIn
    }
}
