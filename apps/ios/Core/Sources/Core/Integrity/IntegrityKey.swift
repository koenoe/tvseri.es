/// The install's App Attest key, as the Keychain keeps it: its id, and
/// whether the server took its attestation. A key Apple couldn't attest yet
/// (`serverUnavailable`) is kept unattested and tried again with the same id.
public struct IntegrityKey: Codable, Sendable, Equatable {
    public var keyId: String
    public var attested: Bool

    public init(keyId: String, attested: Bool) {
        self.keyId = keyId
        self.attested = attested
    }
}
