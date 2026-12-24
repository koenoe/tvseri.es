/// Where the install's App Attest key id lives. It belongs to the install,
/// not the account: sign-out leaves it.
public protocol IntegrityKeyStore: Sendable {
    /// The stored key id, or `nil` when the install has none.
    func read() throws(TokenStoreError) -> IntegrityKey?
    func write(_ key: IntegrityKey)
    func clear()
}
