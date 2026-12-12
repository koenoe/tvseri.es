import Core
import Synchronization

/// An `IntegrityKeyStore` in memory: `swift test` never touches
/// the Keychain.
final class InMemoryIntegrityKeyStore: IntegrityKeyStore {
    private let key: Mutex<IntegrityKey?>

    init(_ key: IntegrityKey? = nil) {
        self.key = Mutex(key)
    }

    func read() -> IntegrityKey? {
        key.withLock { $0 }
    }

    func write(_ key: IntegrityKey) {
        self.key.withLock { $0 = key }
    }

    func clear() {
        key.withLock { $0 = nil }
    }
}
