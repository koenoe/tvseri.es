/// Where the signed-in pair lives between launches.
public protocol TokenStore: Sendable {
    /// The stored pair, or `nil` when signed out.
    func read() throws(TokenStoreError) -> Tokens?
    func write(_ tokens: Tokens) throws(TokenStoreError)
    func clear() throws(TokenStoreError)
    /// Refresh tokens signed out of whose revoke hasn't landed yet.
    func revocations() throws(TokenStoreError) -> [String]
    func writeRevocations(_ tokens: [String]) throws(TokenStoreError)
}
