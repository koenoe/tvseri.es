import Foundation

/// `POST /api/app/me/passkeys/options` (`AppPasskeyCreationSchema`): what the
/// platform provider needs to make a passkey, bytes as base64url. The
/// challenge works once, for five minutes.
public struct PasskeyCreation: Decodable, Sendable, Equatable {
    public let challenge: Data
    /// The account's passkeys, so a device that already holds one says so
    /// rather than making a second.
    public let excludedIDs: [Data]
    public let relyingParty: String
    /// The user handle: the account id's bytes.
    public let userID: Data
    /// The account's address, as the passwords app lists it.
    public let userName: String

    private enum CodingKeys: String, CodingKey {
        case challenge, excludeCredentialIds, rpId, userId, userName
    }
}

extension PasskeyCreation {
    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        func bytes(_ text: String, _ key: CodingKeys) throws -> Data {
            guard let data = Data(base64URLEncoded: text) else {
                throw DecodingError.dataCorruptedError(forKey: key, in: container, debugDescription: "Not base64url")
            }
            return data
        }
        challenge = try bytes(container.decode(String.self, forKey: .challenge), .challenge)
        excludedIDs = try container.decode([String].self, forKey: .excludeCredentialIds).map { try bytes($0, .excludeCredentialIds) }
        relyingParty = try container.decode(String.self, forKey: .rpId)
        userID = try bytes(container.decode(String.self, forKey: .userId), .userId)
        userName = try container.decode(String.self, forKey: .userName)
    }
}
