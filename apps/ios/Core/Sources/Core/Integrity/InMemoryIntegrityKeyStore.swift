import Synchronization

/// An `IntegrityKeyStore` in memory, for tests: `swift test` never touches
/// the Keychain.
public final class InMemoryIntegrityKeyStore: IntegrityKeyStore {
    private let key: Mutex<IntegrityKey?>

    public init(_ key: IntegrityKey? = nil) {
        self.key = Mutex(key)
    }

    public func read() -> IntegrityKey? {
        key.withLock { $0 }
    }

    public func write(_ key: IntegrityKey) {
        self.key.withLock { $0 = key }
    }

    public func clear() {
        key.withLock { $0 = nil }
    }
}
