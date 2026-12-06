import Core
import Synchronization

/// Background time as a log: each activity's name when it began, and what
/// `checkAtEnd` saw as it ended.
final class RecordingBackground: BackgroundActivity {
    private let log = Mutex<[String]>([])
    private let check = Mutex<(@Sendable () -> String)?>(nil)

    var events: [String] { log.withLock { $0 } }

    /// Runs as each activity ends, its answer logged: what the store held
    /// when the system could have suspended the app.
    func checkAtEnd(_ check: @escaping @Sendable () -> String) {
        self.check.withLock { $0 = check }
    }

    func run<T: Sendable>(_ name: String, _ work: () async -> T) async -> T {
        log.withLock { $0.append("begin \(name)") }
        let result = await work()
        let seen = check.withLock { $0 }?() ?? ""
        log.withLock { $0.append("end \(name)\(seen.isEmpty ? "" : ": \(seen)")") }
        return result
    }
}
