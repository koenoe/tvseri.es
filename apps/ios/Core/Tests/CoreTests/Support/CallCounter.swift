import Synchronization

/// Counts calls across the server's sendable closures.
final class CallCounter: Sendable {
    private let value = Mutex(0)

    func next() -> Int {
        value.withLock { count in
            count += 1
            return count
        }
    }
}
