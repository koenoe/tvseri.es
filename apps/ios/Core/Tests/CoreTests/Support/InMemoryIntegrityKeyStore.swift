import Core
import Synchronization

/// An `IntegrityKeyStore` in memory: `swift test` never touches
/// the Keychain.
final class InMemoryIntegrityKeyStore: IntegrityKeyStore {
    private let key: Mutex<IntegrityKey?>
    private let locked = Mutex(false)

    init(_ key: IntegrityKey? = nil) {
        self.key = Mutex(key)
    }

    /// Behaves like a Keychain before the device's first unlock.
    var isLocked: Bool {
        get { locked.withLock { $0 } }
        set { locked.withLock { $0 = newValue } }
    }

    func read() throws(TokenStoreError) -> IntegrityKey? {
        guard !isLocked else { throw .unavailable }
        return key.withLock { $0 }
    }

    func write(_ key: IntegrityKey) {
        self.key.withLock { $0 = key }
    }

    func clear() {
        key.withLock { $0 = nil }
    }
}
