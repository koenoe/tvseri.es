import Foundation

/// Ends the run when the main thread is stuck in one layout pass: a loop
/// there never hands a frame back, so no wait on frames can time out and
/// the suite would hang without a word. Off the main thread, it asks main
/// for a sign of life every second and stops the process, saying what
/// looped, once none has come for `limit` seconds.
final class LayoutWatchdog: Sendable {
    private let task: Task<Void, Never>

    init(_ what: String, limit: Int = 20) {
        task = Task.detached(priority: .high) {
            while !Task.isCancelled {
                let answered = Answered()
                Task { @MainActor in answered.mark() }
                for _ in 0..<limit where !answered.value {
                    try? await Task.sleep(for: .seconds(1))
                    if Task.isCancelled { return }
                }
                guard answered.value else { fatalError("\(what): the main thread gave no frame back for \(limit) s, a layout loop") }
                try? await Task.sleep(for: .seconds(1))
            }
        }
    }

    func stop() {
        task.cancel()
    }
}

/// Main answered once
private final class Answered: @unchecked Sendable {
    private let lock = NSLock()
    private var answered = false

    var value: Bool { lock.withLock { answered } }

    func mark() {
        lock.withLock { answered = true }
    }
}
