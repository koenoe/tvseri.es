import Foundation
import Synchronization

/// Loads a screen's answer, painting the stored one first: `stored(_:)` for the
/// first frame, then `load(_:)`, which revalidates with the stored ETag and
/// deduplicates concurrent in-flight requests for the same screen key. A 304
/// paints the stored snapshot; it's never an error.
public final class ScreenLoader: Sendable {
    private final class InFlight: Sendable {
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
            var preCancelled: Set<UUID> = []
        }

        private let state = Mutex(State())

        func writeIfCurrent(generation: UInt64, isMember: Bool, write: () -> Void) -> Bool {
            state.withLock { s in
                if isMember && s.generation != generation {
                    return false
                }
                write()
                return true
            }
        }

        func endSession() {
            let memberTasks: [Task<Void, Never>] = state.withLock { s in
                s.generation &+= 1
                var tasks: [Task<Void, Never>] = []
                for entry in s.entries.values where entry.isMember {
                    tasks.append(entry.task)
                }
                return tasks
            }
            for task in memberTasks {
                task.cancel()
            }
        }

        func run<Value: Sendable>(
            key: String,
            isMember: Bool,
            work: @escaping @Sendable (_ generation: UInt64) async throws(LoadError) -> Value
        ) async throws(LoadError) -> Value {
            if Task.isCancelled {
                throw .api(.transport(.cancelled))
            }
            let waiter = UUID()
            let result: Result<any Sendable, LoadError> = await withTaskCancellationHandler {
                await withCheckedContinuation { continuation in
                    var createdTask: Task<Void, Never>?
                    let cancelledImmediately: Bool = state.withLock { s in
                        if s.preCancelled.remove(waiter) != nil || Task.isCancelled {
                            return true
                        }
                        if var existing = s.entries[key],
                           existing.isMember == isMember,
                           existing.generation == s.generation {
                            existing.waiters[waiter] = continuation
                            s.entries[key] = existing
                            return false
                        }
                        let entryID = UUID()
                        let gen = s.generation
                        let created = Task<Void, Never> {
                            let outcome: Result<any Sendable, LoadError>
                            do throws(LoadError) {
                                outcome = .success(try await work(gen))
                            } catch {
                                outcome = .failure(error)
                            }
                            self.finish(key: key, entryID: entryID, result: outcome)
                        }
                        s.entries[key] = Entry(
                            id: entryID,
                            isMember: isMember,
                            generation: gen,
                            task: created,
                            waiters: [waiter: continuation]
                        )
                        createdTask = created
                        return false
                    }
                    _ = createdTask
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

        private func finish(key: String, entryID: UUID, result: Result<any Sendable, LoadError>) {
            let entry: Entry? = state.withLock { s in
                guard s.entries[key]?.id == entryID else { return nil }
                return s.entries.removeValue(forKey: key)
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
                s.preCancelled.insert(waiter)
                return (nil, nil)
            }
            result.1?.cancel()
            result.0?.resume(returning: .failure(.api(.transport(.cancelled))))
        }
    }

    private let client: APIClient
    private let store: any SnapshotStore
    private let inFlight = InFlight()

    public init(client: APIClient, store: any SnapshotStore) {
        self.client = client
        self.store = store
    }

    /// Cancels every in-flight `.member` load and prevents late writes from the
    /// ending session from recreating snapshots after `SnapshotStore.removeAll()`.
    public func endSession() {
        inFlight.endSession()
    }

    /// The last answer kept on the device, without the network.
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        store.read(screen.key).flatMap { try? decode(Value.self, $0.body) }
    }

    /// Saves a fresh server response directly into the snapshot store (e.g.
    /// the refreshed `SeriesMe` returned by `POST /api/app/series/:id/marks`).
    public func save<Value>(_ response: APIResponse, for screen: Screen<Value>) {
        store.write(Snapshot(body: response.body, etag: response.etag), for: screen.key)
    }

    /// Evicts one cached screen snapshot (e.g. after a mutation invalidates it).
    public func remove<Value>(_ screen: Screen<Value>) {
        store.remove(screen.key)
    }

    /// The current answer, stored for the next launch. Concurrent callers for
    /// the same screen key share one in-flight request.
    public func load<Value>(_ screen: Screen<Value>) async throws(LoadError) -> Value {
        let isMember = screen.access == .member
        return try await inFlight.run(key: screen.key, isMember: isMember) { [self] generation throws(LoadError) in
            let snapshot = store.read(screen.key)
            let kept = snapshot.flatMap { try? decode(Value.self, $0.body) }
            let etag = kept == nil ? nil : snapshot?.etag

            let response = try await get(screen, ifNoneMatch: etag)
            if response.isNotModified {
                if let kept { return kept }
                // A 304 we didn't ask for (no usable snapshot): ask in full.
                _ = inFlight.writeIfCurrent(generation: generation, isMember: isMember) {
                    store.remove(screen.key)
                }
                return try storeFresh(screen, await get(screen, ifNoneMatch: nil), isMember: isMember, generation: generation, as: Value.self)
            }
            return try storeFresh(screen, response, isMember: isMember, generation: generation, as: Value.self)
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
            if error == .notFound { store.remove(screen.key) }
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
        isMember: Bool,
        generation: UInt64,
        as type: Value.Type
    ) throws(LoadError) -> Value {
        let decoded: Value
        do {
            decoded = try decode(type, response.body)
        } catch {
            throw .undecodable
        }
        let wrote = inFlight.writeIfCurrent(generation: generation, isMember: isMember) {
            store.write(Snapshot(body: response.body, etag: response.etag), for: screen.key)
        }
        if !wrote {
            throw .api(.transport(.cancelled))
        }
        return decoded
    }

    private func decode<Value: Decodable>(_ type: Value.Type, _ data: Data) throws -> Value {
        try JSONDecoder().decode(type, from: data)
    }
}
