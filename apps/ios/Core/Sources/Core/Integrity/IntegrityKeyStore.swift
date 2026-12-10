/// Where the install's App Attest key id lives. It belongs to the install,
/// not the account: sign-out leaves it.
public protocol IntegrityKeyStore: Sendable {
    func read() -> IntegrityKey?
    func write(_ key: IntegrityKey)
    func clear()
}
