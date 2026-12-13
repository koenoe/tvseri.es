import Foundation

/// What a passkey sign-in signs: the auth server's single-use challenge
/// (five minutes) and the relying party the passkey belongs to, from
/// `POST /passkey/options`.
public struct PasskeyChallenge: Sendable, Equatable {
    public let challenge: Data
    /// The registrable domain (`tvseri.es`): the platform provider's
    /// `relyingPartyIdentifier`.
    public let relyingParty: String

    public init(challenge: Data, relyingParty: String) {
        self.challenge = challenge
        self.relyingParty = relyingParty
    }
}
