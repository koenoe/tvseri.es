/// Where the signed-in pair lives between launches.
public protocol TokenStore: Sendable {
    /// The stored pair, or `nil` when signed out.
    func read() throws(TokenStoreError) -> Tokens?
    func write(_ tokens: Tokens) throws(TokenStoreError)
    func clear() throws(TokenStoreError)
}

public enum TokenStoreError: Error, Sendable, Equatable {
    /// The store can't be read right now (a Keychain before first unlock).
    /// Never a reason to sign out.
    case unavailable
}
