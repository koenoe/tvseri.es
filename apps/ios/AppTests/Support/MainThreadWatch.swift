import Foundation

/// Pings the main queue from a thread of its own every 5 ms and keeps the
/// longest a ping waited: how long the main thread went without handing
/// back. Silent for `limit` seconds, it stops the run with its label: a
/// layout loop never hands a frame back, so no wait on frames can time out
/// and the suite would hang without a word. 8 by default, as the device's
/// watchdog kills the app at 10.
final class MainThreadWatch: @unchecked Sendable {
    private let label: String
    private let limit: Int
    private let lock = NSLock()
    private var longest: UInt64 = 0
    private var longestSent: UInt64 = 0
    private let started = DispatchTime.now().uptimeNanoseconds
    private var lastAnswer = DispatchTime.now().uptimeNanoseconds
    private var running = true

    init(_ label: String, limit: Int = 8) {
        self.label = label
        self.limit = limit
        let thread = Thread { [self] in run() }
        thread.qualityOfService = .userInteractive
        thread.start()
    }

    /// Stops pinging; the longest wait.
    @discardableResult
    func stop() -> Duration {
        lock.withLock {
            running = false
            return .nanoseconds(Int64(longest))
        }
    }

    /// When the longest wait began, from `init`
    var longestStart: Duration {
        lock.withLock { .nanoseconds(Int64(longestSent > started ? longestSent - started : 0)) }
    }

    private func run() {
        while lock.withLock({ running }) {
            let sent = DispatchTime.now().uptimeNanoseconds
            DispatchQueue.main.async { [self] in
                let now = DispatchTime.now().uptimeNanoseconds
                lock.withLock {
                    if now - sent > longest {
                        longest = now - sent
                        longestSent = sent
                    }
                    lastAnswer = now
                }
            }
            Thread.sleep(forTimeInterval: 0.005)
            // The main thread may have answered after `now` was read.
            let now = DispatchTime.now().uptimeNanoseconds
            let last = lock.withLock { lastAnswer }
            if now > last, now - last > UInt64(limit) * 1_000_000_000 {
                fatalError("the main thread hung for \(limit) s: \(label)")
            }
        }
    }
}

extension Duration {
    var ms: Int {
        let (seconds, attoseconds) = components
        return Int(seconds) * 1000 + Int(attoseconds / 1_000_000_000_000_000)
    }
}
