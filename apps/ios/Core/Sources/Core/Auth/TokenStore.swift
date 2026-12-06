/// Where the signed-in pair lives between launches.
public protocol TokenStore: Sendable {
    /// The stored pair, or `nil` when signed out.
    func read() throws(TokenStoreError) -> Tokens?
    func write(_ tokens: Tokens) throws(TokenStoreError)
    func clear() throws(TokenStoreError)
}
