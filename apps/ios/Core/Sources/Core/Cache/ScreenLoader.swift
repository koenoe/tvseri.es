import Foundation

/// Loads a screen's answer, painting the stored one first: `stored(_:)` for the
/// first frame, then `load(_:)`, which revalidates with the stored ETag and
/// deduplicates concurrent in-flight requests for the same screen key. A 304
/// paints the stored snapshot; it's never an error.
public final class ScreenLoader: Sendable {
    private actor InFlight {
        private struct Entry {
            var task: Task<Result<Data, LoadError>, Never>
            var waiters: Set<UUID>
        }

        private var entries: [String: Entry] = [:]

        func run(key: String, work: @escaping @Sendable () async throws(LoadError) -> Data) async throws(LoadError) -> Data {
            let waiter = UUID()
            let task: Task<Result<Data, LoadError>, Never>
            if var existing = entries[key] {
                existing.waiters.insert(waiter)
                entries[key] = existing
                task = existing.task
            } else {
                let created = Task<Result<Data, LoadError>, Never> {
                    do throws(LoadError) {
                        return .success(try await work())
                    } catch {
                        return .failure(error)
                    }
                }
                entries[key] = Entry(task: created, waiters: [waiter])
                task = created
            }

            defer { release(waiter: waiter, forKey: key) }

            let result = await withTaskCancellationHandler {
                await task.value
            } onCancel: {
                Task { await self.release(waiter: waiter, forKey: key) }
            }
            return try result.get()
        }

        private func release(waiter: UUID, forKey key: String) {
            guard var entry = entries[key] else { return }
            entry.waiters.remove(waiter)
            if entry.waiters.isEmpty {
                entry.task.cancel()
                entries.removeValue(forKey: key)
            } else {
                entries[key] = entry
            }
        }
    }

    private let client: APIClient
    private let store: any SnapshotStore
    private let inFlight = InFlight()

    public init(client: APIClient, store: any SnapshotStore) {
        self.client = client
        self.store = store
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
        let data = try await inFlight.run(key: screen.key) { [self] () async throws(LoadError) -> Data in
            let snapshot = store.read(screen.key)
            let kept = snapshot.flatMap { try? decode(Value.self, $0.body) }
            let etag = kept == nil ? nil : snapshot?.etag

            let response = try await get(screen, ifNoneMatch: etag)
            if response.isNotModified {
                if let snapshot, kept != nil { return snapshot.body }
                // A 304 we didn't ask for (no usable snapshot): ask in full.
                store.remove(screen.key)
                return try storeFresh(screen, await get(screen, ifNoneMatch: nil), as: Value.self)
            }
            return try storeFresh(screen, response, as: Value.self)
        }
        guard let value = try? decode(Value.self, data) else {
            throw .undecodable
        }
        return value
    }

    // MARK: Private

    private func get<Value>(_ screen: Screen<Value>, ifNoneMatch: String?) async throws(LoadError) -> APIResponse {
        if Task.isCancelled {
            throw .api(.transport(.cancelled))
        }
        let response: APIResponse
        do throws(APIError) {
            response = try await client.get(screen.path, query: screen.query, ifNoneMatch: ifNoneMatch, access: screen.access)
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
        as type: Value.Type
    ) throws(LoadError) -> Data {
        guard (try? decode(type, response.body)) != nil else {
            throw .undecodable
        }
        store.write(Snapshot(body: response.body, etag: response.etag), for: screen.key)
        return response.body
    }

    private func decode<Value: Decodable>(_ type: Value.Type, _ data: Data) throws -> Value {
        try JSONDecoder().decode(type, from: data)
    }
}
