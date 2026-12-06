#if DEBUG
import Synchronization

/// Every request path the demo stack answered, in order: a test's proof
/// that something did (or didn't) ask the server again.
nonisolated final class RequestLog: Sendable {
    private let paths = Mutex<[String]>([])

    var all: [String] { paths.withLock { $0 } }

    func record(_ path: String) {
        paths.withLock { $0.append(path) }
    }
}
#endif
