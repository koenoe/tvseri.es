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
