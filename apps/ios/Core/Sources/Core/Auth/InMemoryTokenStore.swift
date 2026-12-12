import Synchronization

/// A `TokenStore` in memory, for tests and previews: `swift test` never
/// touches the Keychain.
public final class InMemoryTokenStore: TokenStore {
    private struct State {
        var tokens: Tokens?
        var revocations: [String] = []
        var isLocked = false
    }

    private let state = Mutex(State())

    public init(_ tokens: Tokens? = nil) {
        state.withLock { $0.tokens = tokens }
    }

    /// Behaves like a Keychain before the device's first unlock.
    public var isLocked: Bool {
        get { state.withLock { $0.isLocked } }
        set { state.withLock { $0.isLocked = newValue } }
    }

    public func read() throws(TokenStoreError) -> Tokens? {
        try state.withLock { state throws(TokenStoreError) in
            guard !state.isLocked else { throw .unavailable }
            return state.tokens
        }
    }

    public func write(_ tokens: Tokens) throws(TokenStoreError) {
        try state.withLock { state throws(TokenStoreError) in
            guard !state.isLocked else { throw .unavailable }
            state.tokens = tokens
        }
    }

    public func clear() throws(TokenStoreError) {
        try state.withLock { state throws(TokenStoreError) in
            guard !state.isLocked else { throw .unavailable }
            state.tokens = nil
        }
    }

    public func revocations() throws(TokenStoreError) -> [String] {
        try state.withLock { state throws(TokenStoreError) in
            guard !state.isLocked else { throw .unavailable }
            return state.revocations
        }
    }

    public func writeRevocations(_ tokens: [String]) throws(TokenStoreError) {
        try state.withLock { state throws(TokenStoreError) in
            guard !state.isLocked else { throw .unavailable }
            state.revocations = tokens
        }
    }
}
