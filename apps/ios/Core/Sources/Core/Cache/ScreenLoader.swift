import Foundation
import Synchronization

/// Loads a screen's answer, painting the kept one first: `restore(_:)` reads
/// the disk's copy off the main thread into memory, `cached(_:)` paints it
/// from memory (a view's body, a page's first frame), then `load(_:)`
/// revalidates with the stored ETag and deduplicates concurrent in-flight
/// requests for the same screen key. A 304 paints the stored snapshot; it's
/// never an error. Decoded answers are kept in memory in front of the disk
/// (`Memory`).
public final class ScreenLoader: Sendable {
    /// The last decoded answers, most recently used kept. Filled by a read of
    /// the disk and by a fresh answer that reached the disk; emptied with the
    /// session, so a member's answers never outlive it.
    private final class Memory: Sendable {
        /// Enough for every screen a session moves between (Home, a few
        /// series with their seasons, a profile's pages), small enough that
        /// it never grows with how long the app stays open.
        static let capacity = 64

        private struct State {
            var cache = LRUCache<String, any Sendable>(capacity: Memory.capacity)
            /// Bumped by `removeAll()`: a disk read that started before it
            /// lands nowhere.
            var generation: UInt64 = 0
        }

        /// A key with nothing on the disk: remembered, so a body asking for
        /// a screen never stored doesn't try the disk on every pass.
        private struct Missing: Sendable {}

        /// A decoded answer beside the ETag of the snapshot it was read
        /// from, so a 304 hands it back as it is: no disk read, no decode,
        /// the same value. `answeredAt`: when the server gave a public
        /// answer (`load`'s freshness); nil for one read from the disk.
        struct Kept: Sendable {
            let value: any Sendable
            let etag: String?
            let answeredAt: Date?
        }

        private let state = Mutex(State())

        var generation: UInt64 { state.withLock { $0.generation } }

        /// `.some(nil)` when the disk is known to have nothing for `key`;
        /// `nil` when memory doesn't know.
        func value<Value>(_ key: String, as type: Value.Type) -> Value?? {
            state.withLock { s in
                switch s.cache.value(for: key) {
                case nil: nil
                case is Missing: .some(nil)
                case let kept as Kept: (kept.value as? Value).map { .some($0) }
                default: nil
                }
            }
        }

        /// The answer for `key` if the server gave it at `since` or later.
        func answered<Value>(_ key: String, as type: Value.Type, since: Date) -> Value? {
            state.withLock { s in
                guard let kept = s.cache.value(for: key) as? Kept,
                      let at = kept.answeredAt, at >= since else { return nil }
                return kept.value as? Value
            }
        }

        /// The decoded answer for `key` with its snapshot's ETag
        func kept<Value>(_ key: String, as type: Value.Type) -> (value: Value, etag: String?)? {
            state.withLock { s in
                guard let kept = s.cache.value(for: key) as? Kept, let value = kept.value as? Value else { return nil }
                return (value, kept.etag)
            }
        }

        func setMissing(_ key: String, ifGeneration generation: UInt64) {
            set(Missing(), for: key, ifGeneration: generation)
        }

        func set(_ value: any Sendable, for key: String, ifGeneration generation: UInt64? = nil) {
            state.withLock { s in
                if let generation, generation != s.generation { return }
                s.cache.set(value, for: key)
            }
        }

        func remove(_ key: String) {
            state.withLock { $0.cache.remove(key) }
        }

        func removeAll() {
            state.withLock { s in
                s.generation &+= 1
                s.cache.removeAll()
            }
        }
    }

    private final class InFlight: Sendable {
        /// What a request's work needs to know to write its answer: its
        /// session and whether a fresher request for the key superseded it.
        struct Ticket: Sendable {
            let generation: UInt64
            let entryID: UUID
            let isMember: Bool
        }

        private struct Entry {
            let id: UUID
            let isMember: Bool
            let generation: UInt64
            let task: Task<Void, Never>
            var waiters: [UUID: CheckedContinuation<Result<any Sendable, LoadError>, Never>]
        }

        private struct State {
            var generation: UInt64 = 0
            var entries: [String: Entry] = [:]
            /// Requests a `joining: false` load superseded: their callers still
            /// get their answer, but it no longer reaches the disk.
            var superseded: [UUID: Entry] = [:]
            var preCancelled: Set<UUID> = []
        }

        private let state = Mutex(State())

        /// Writes unless the request's session ended (false) or a fresher
        /// request superseded it (skipped, still true: its answer stands for
        /// its own callers).
        func writeIfCurrent(_ ticket: Ticket, write: () -> Void) -> Bool {
            state.withLock { s in
                if ticket.isMember && s.generation != ticket.generation {
                    return false
                }
                if s.superseded[ticket.entryID] == nil {
                    write()
                }
                return true
            }
        }

        var session: UInt64 { state.withLock { $0.generation } }

        /// Runs `write` unless the session `generation` names has ended,
        /// under the lock `endSession()` takes: it never lands after it.
        func writeIfSession(_ generation: UInt64, write: () -> Void) {
            state.withLock { s in
                if s.generation == generation { write() }
            }
        }

        func endSession() {
            let memberTasks: [Task<Void, Never>] = state.withLock { s in
                s.generation &+= 1
                let live = s.entries.values.filter(\.isMember)
                let superseded = s.superseded.values.filter(\.isMember)
                return (live + superseded).map(\.task)
            }
            for task in memberTasks {
                task.cancel()
            }
        }

        func run<Value: Sendable>(
            key: String,
            isMember: Bool,
            joining: Bool,
            work: @escaping @Sendable (Ticket) async throws(LoadError) -> Value
        ) async throws(LoadError) -> Value {
            if Task.isCancelled {
                throw .api(.transport(.cancelled))
            }
            let waiter = UUID()
            let result: Result<any Sendable, LoadError> = await withTaskCancellationHandler {
                await withCheckedContinuation { continuation in
                    var replaced: Entry?
                    let cancelledImmediately: Bool = state.withLock { s in
                        if s.preCancelled.remove(waiter) != nil || Task.isCancelled {
                            return true
                        }
                        if var existing = s.entries[key] {
                            let current = existing.isMember == isMember && existing.generation == s.generation
                            if current && joining {
                                existing.waiters[waiter] = continuation
                                s.entries[key] = existing
                                return false
                            }
                            if current {
                                // A request asked to see a write that the one in
                                // flight may predate: the old one still answers
                                // its own callers.
                                s.superseded[existing.id] = existing
                            } else {
                                // An entry from an ended session (or the other
                                // access) is about to be overwritten: its
                                // `finish` would no longer find it, so its
                                // waiters would never resume. They are
                                // resumed below instead.
                                replaced = existing
                            }
                        }
                        let ticket = Ticket(generation: s.generation, entryID: UUID(), isMember: isMember)
                        let created = Task<Void, Never> {
                            let outcome: Result<any Sendable, LoadError>
                            do throws(LoadError) {
                                outcome = .success(try await work(ticket))
                            } catch {
                                outcome = .failure(error)
                            }
                            self.finish(key: key, entryID: ticket.entryID, result: outcome)
                        }
                        s.entries[key] = Entry(
                            id: ticket.entryID,
                            isMember: isMember,
                            generation: ticket.generation,
                            task: created,
                            waiters: [waiter: continuation]
                        )
                        return false
                    }
                    if let replaced {
                        replaced.task.cancel()
                        for stale in replaced.waiters.values {
                            stale.resume(returning: .failure(.api(.transport(.cancelled))))
                        }
                    }
                    if cancelledImmediately {
                        continuation.resume(returning: .failure(.api(.transport(.cancelled))))
                    }
                }
            } onCancel: {
                self.cancelWaiter(waiter, forKey: key)
            }
            state.withLock { _ = $0.preCancelled.remove(waiter) }
            guard let typed = try result.get() as? Value else {
                throw .undecodable
            }
            return typed
        }

        /// How many callers wait on the request in flight for `key` (tests:
        /// a joined read is a fact to wait for, not a timing).
        func waiterCount(forKey key: String) -> Int {
            state.withLock { $0.entries[key]?.waiters.count ?? 0 }
        }

        private func finish(key: String, entryID: UUID, result: Result<any Sendable, LoadError>) {
            let entry: Entry? = state.withLock { s in
                if s.entries[key]?.id == entryID {
                    return s.entries.removeValue(forKey: key)
                }
                return s.superseded.removeValue(forKey: entryID)
            }
            guard let entry else { return }
            for continuation in entry.waiters.values {
                continuation.resume(returning: result)
            }
        }

        private func cancelWaiter(_ waiter: UUID, forKey key: String) {
            let result: (CheckedContinuation<Result<any Sendable, LoadError>, Never>?, Task<Void, Never>?) = state.withLock { s in
                if var entry = s.entries[key], let cont = entry.waiters.removeValue(forKey: waiter) {
                    var taskToCancel: Task<Void, Never>?
                    if entry.waiters.isEmpty {
                        taskToCancel = entry.task
                        s.entries.removeValue(forKey: key)
                    } else {
                        s.entries[key] = entry
                    }
                    return (cont, taskToCancel)
                }
                if let id = s.superseded.first(where: { $0.value.waiters[waiter] != nil })?.key,
                   var entry = s.superseded[id],
                   let cont = entry.waiters.removeValue(forKey: waiter) {
                    var taskToCancel: Task<Void, Never>?
                    if entry.waiters.isEmpty {
                        taskToCancel = entry.task
                        s.superseded.removeValue(forKey: id)
                    } else {
                        s.superseded[id] = entry
                    }
                    return (cont, taskToCancel)
                }
                s.preCancelled.insert(waiter)
                return (nil, nil)
            }
            result.1?.cancel()
            result.0?.resume(returning: .failure(.api(.transport(.cancelled))))
        }
    }

    /// How long a public answer stands without asking again: a tile's
    /// press-down read and the page that opens from it, a quick back and
    /// forth. Member answers always ask, so a write is never hidden.
    public static let publicFreshness: TimeInterval = 30

    private let client: APIClient
    private let store: any SnapshotStore
    private let inFlight = InFlight()
    private let memory = Memory()
    private let now: @Sendable () -> Date

    public init(client: APIClient, store: any SnapshotStore, now: @escaping @Sendable () -> Date = Date.init) {
        self.client = client
        self.store = store
        self.now = now
    }

    /// Cancels every in-flight `.member` load, whose late answer lands
    /// nowhere, and forgets every answer kept. Memory goes last: a disk read
    /// under way would bring its snapshot back into it.
    public func endSession() {
        inFlight.endSession()
        store.removeAll()
        memory.removeAll()
    }

    /// The last answer kept in memory, never the disk: cheap enough for a
    /// view's body. Nil until a `restore(_:)` or a `load(_:)` brought it in.
    public func cached<Value>(_ screen: Screen<Value>) -> Value? {
        guard screen.persists else { return nil }
        return memory.value(screen.key, as: Value.self) ?? nil
    }

    /// The last answer kept on the device, read and decoded off the caller's
    /// thread the first time and kept in memory, so `cached(_:)` paints it.
    @concurrent
    public func restore<Value>(_ screen: Screen<Value>) async -> Value? {
        stored(screen)
    }

    /// The last answer kept on the device, without the network: from memory
    /// when it's there, else decoded from the disk, on the caller's thread,
    /// once and kept in memory. Only for what must paint before the first
    /// frame (the launch's member and Home hint); everything else
    /// `restore(_:)`s.
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        guard screen.persists else { return nil }
        if let known = memory.value(screen.key, as: Value.self) {
            return known
        }
        let generation = memory.generation
        guard let snapshot = store.read(screen.key),
              let decoded = try? decode(Value.self, snapshot.body) else {
            memory.setMissing(screen.key, ifGeneration: generation)
            return nil
        }
        memory.set(Memory.Kept(value: decoded, etag: snapshot.etag, answeredAt: nil), for: screen.key, ifGeneration: generation)
        return decoded
    }

    /// How many callers share the request in flight for `screen`.
    func waiterCount<Value>(_ screen: Screen<Value>) -> Int {
        inFlight.waiterCount(forKey: screen.key)
    }

    /// Saves a fresh server response directly into the snapshot store (e.g.
    /// the refreshed `SeriesMe` returned by `POST /api/app/series/:id/marks`).
    public func save<Value>(_ response: APIResponse, for screen: Screen<Value>) {
        guard screen.persists else { return }
        write(response, for: screen)
    }

    /// The session now, for a save that finishes off the main thread
    /// (`save(_:for:session:)`).
    public var session: UInt64 { inFlight.session }

    /// `save(_:for:)` for an answer read in `session`: nothing once that
    /// session has ended, so a save that finishes after a sign-out leaves
    /// nothing on the device.
    public func save<Value>(_ response: APIResponse, for screen: Screen<Value>, session: UInt64) {
        guard screen.persists else { return }
        inFlight.writeIfSession(session) { write(response, for: screen) }
    }

    /// Evicts one cached screen snapshot (e.g. after a mutation invalidates it).
    public func remove<Value>(_ screen: Screen<Value>) {
        memory.remove(screen.key)
        store.remove(screen.key)
    }

    /// The current answer, stored for the next launch. Concurrent callers for
    /// the same screen key share one in-flight request. `joining: false` (a
    /// reload after a write) never joins one: a request already in flight may
    /// have left before the write landed. It becomes the key's request for
    /// later callers, and the older one only answers its own.
    public func load<Value>(_ screen: Screen<Value>, joining: Bool = true) async throws(LoadError) -> Value {
        let isMember = screen.access == .member
        if joining, !isMember, screen.persists,
           let answered = memory.answered(screen.key, as: Value.self, since: now().addingTimeInterval(-Self.publicFreshness)) {
            return answered
        }
        return try await inFlight.run(key: screen.key, isMember: isMember, joining: joining) { [self] ticket throws(LoadError) in
            // The decoded answer in memory, else the disk's, decoded once
            // and kept: a 304 hands it back as it is
            let known = screen.persists ? memory.kept(screen.key, as: Value.self) : nil
            let kept: Value?
            let etag: String?
            if let known {
                (kept, etag) = (known.value, known.etag)
            } else {
                let snapshot = screen.persists ? store.read(screen.key) : nil
                kept = snapshot.flatMap { try? decode(Value.self, $0.body) }
                etag = kept == nil ? nil : snapshot?.etag
            }

            let response = try await get(screen, ifNoneMatch: etag)
            if response.isNotModified {
                if let kept {
                    let answeredAt: Date? = isMember ? nil : now()
                    _ = inFlight.writeIfCurrent(ticket) {
                        memory.set(Memory.Kept(value: kept, etag: etag, answeredAt: answeredAt), for: screen.key)
                    }
                    return kept
                }
                // A 304 we didn't ask for (no usable snapshot): ask in full.
                _ = inFlight.writeIfCurrent(ticket) {
                    memory.remove(screen.key)
                    store.remove(screen.key)
                }
                return try storeFresh(screen, await get(screen, ifNoneMatch: nil), ticket: ticket, as: Value.self)
            }
            return try storeFresh(screen, response, ticket: ticket, as: Value.self)
        }
    }

    // MARK: Private

    private func get<Value>(_ screen: Screen<Value>, ifNoneMatch: String?) async throws(LoadError) -> APIResponse {
        if Task.isCancelled {
            throw .api(.transport(.cancelled))
        }
        let response: APIResponse
        do throws(APIError) {
            response = try await client.get(screen.path, queryItems: screen.queryItems, ifNoneMatch: ifNoneMatch, access: screen.access)
        } catch {
            // Gone on the server: what was kept for it is gone too.
            if error == .notFound {
                memory.remove(screen.key)
                store.remove(screen.key)
            }
            throw .api(error)
        }
        if Task.isCancelled {
            throw .api(.transport(.cancelled))
        }
        return response
    }

    private func storeFresh<Value: Decodable>(
        _ screen: Screen<Value>,
        _ response: APIResponse,
        ticket: InFlight.Ticket,
        as type: Value.Type
    ) throws(LoadError) -> Value {
        let decoded: Value
        do {
            decoded = try decode(type, response.body)
        } catch {
            throw .undecodable
        }
        let wrote = inFlight.writeIfCurrent(ticket) {
            guard screen.persists else { return }
            // An outage's answer: never over a good kept copy, and never
            // reused, so Try again asks the server again.
            if (decoded as? any PartialAnswer)?.degraded == true {
                memory.remove(screen.key)
                if store.read(screen.key) == nil {
                    store.write(Snapshot(body: response.body, etag: nil), for: screen.key)
                }
                return
            }
            let answeredAt: Date? = screen.access == .public ? now() : nil
            memory.set(Memory.Kept(value: decoded, etag: response.etag, answeredAt: answeredAt), for: screen.key)
            store.write(Snapshot(body: response.body, etag: response.etag), for: screen.key)
        }
        if !wrote {
            throw .api(.transport(.cancelled))
        }
        return decoded
    }

    private func write<Value>(_ response: APIResponse, for screen: Screen<Value>) {
        // The next `stored(_:)` decodes this one from the disk.
        memory.remove(screen.key)
        store.write(Snapshot(body: response.body, etag: response.etag), for: screen.key)
    }

    private func decode<Value: Decodable>(_ type: Value.Type, _ data: Data) throws -> Value {
        try JSONDecoder().decode(type, from: data)
    }
}

/// An answer the server can send in part during an outage (`degraded`):
/// the screen loader keeps the device's good copy rather than this one.
public protocol PartialAnswer {
    var degraded: Bool { get }
}
