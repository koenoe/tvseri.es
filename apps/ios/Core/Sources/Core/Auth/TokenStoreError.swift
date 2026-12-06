public enum TokenStoreError: Error, Sendable, Equatable {
    /// The store can't be read right now (a Keychain before first unlock).
    /// Never a reason to sign out.
    case unavailable
}
