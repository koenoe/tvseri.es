import Testing

/// Holds callers until `count` have arrived or `timeout` passes, then lets
/// them all through.
actor Gate {
    enum Kind: Sendable { case token, unauthorized }

    private let count: Int
    private let timeout: Duration
    private var waiting: [CheckedContinuation<Void, Never>] = []
    private var open = false

    init(count: Int, timeout: Duration) {
        self.count = count
        self.timeout = timeout
    }

    func arrive() async {
        if open { return }
        if waiting.isEmpty {
            let timeout = timeout
            Task { [weak self] in
                try? await Task.sleep(for: timeout)
                await self?.release()
            }
        }
        await withCheckedContinuation { continuation in
            waiting.append(continuation)
            if waiting.count >= count { release() }
        }
    }

    private func release() {
        open = true
        let all = waiting
        waiting.removeAll()
        all.forEach { $0.resume() }
    }
}

/// Deterministic two-sided test barrier: `wait()` suspends the request until
/// `release()` is called, while `waitUntilEntered()` suspends the test until
/// the request has reached `wait()`.
actor ManualGate {
    private var entered = false
    private var released = false
    private var entryWaiters: [CheckedContinuation<Void, Never>] = []
    private var releaseWaiters: [CheckedContinuation<Void, Never>] = []

    func wait() async {
        entered = true
        let waiters = entryWaiters
        entryWaiters.removeAll()
        waiters.forEach { $0.resume() }
        if released { return }
        await withCheckedContinuation { continuation in
            releaseWaiters.append(continuation)
        }
    }

    func waitUntilEntered() async {
        if entered { return }
        await withCheckedContinuation { continuation in
            entryWaiters.append(continuation)
        }
    }

    func release() {
        released = true
        let waiters = releaseWaiters
        releaseWaiters.removeAll()
        waiters.forEach { $0.resume() }
    }
}

/// Polls `condition` for up to five seconds: something in the background
/// that signals nobody when it lands.
func waitUntil(_ condition: @Sendable () async -> Bool) async throws {
    for _ in 0..<500 {
        if await condition() { return }
        try await Task.sleep(for: .milliseconds(10))
    }
    Issue.record("condition never held")
}
