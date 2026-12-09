import Foundation

/// One series' writes still in flight, as the web's `createChains` keeps
/// them: they reach the server one at a time in the order they were made,
/// so the server applies them in that order too. `base` is the member's
/// state as the server last answered; what a surface shows is `base` with
/// every pending write's optimistic change on top (`live`), so a write that
/// fails takes back only its own change, never one made after it.
struct SeriesWrites {
    struct Pending {
        let id: UUID
        let command: SeriesMarkCommand
        let newWatchedCount: Int?
    }

    var base: SeriesMe?
    private(set) var pending: [Pending] = []
    /// The last write sent: the next one waits for it.
    private(set) var tail: Task<Void, Never>?

    init(base: SeriesMe?) {
        self.base = base
    }

    /// `base` with the pending writes' optimistic changes, in order.
    var live: SeriesMe? {
        guard var me = base else { return nil }
        for write in pending {
            SeriesMutations.apply(write.command, to: &me, newWatchedCount: write.newWatchedCount)
        }
        return me
    }

    /// Queues a write behind the ones pending; `send` runs once they have all answered.
    mutating func enqueue(
        _ write: Pending,
        send: @escaping @MainActor @Sendable () async -> Result<SeriesMe, LoadError>
    ) -> Task<Result<SeriesMe, LoadError>, Never> {
        pending.append(write)
        let previous = tail
        let sent = Task { @MainActor in
            await previous?.value
            return await send()
        }
        tail = Task { _ = await sent.value }
        return sent
    }

    /// A write answered: the server's answer is the new base; a failure leaves the base as it was.
    mutating func settle(_ id: UUID, answer: SeriesMe?) {
        pending.removeAll { $0.id == id }
        if let answer { base = answer }
    }
}
