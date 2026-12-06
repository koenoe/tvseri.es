import Foundation

/// Why a screen has no fresh answer. Its stored snapshot, if any, still paints.
public enum LoadError: Error, Sendable, Equatable {
    case api(APIError)
    /// The server's answer didn't match this build's model.
    case undecodable
}

/// Loads a screen's answer, painting the stored one first: `stored(_:)` for the
/// first frame, then `load(_:)`, which revalidates with the stored ETag. A 304
/// paints the stored snapshot; it's never an error.
public final class ScreenLoader: Sendable {
    private let client: APIClient
    private let store: any SnapshotStore

    public init(client: APIClient, store: any SnapshotStore) {
        self.client = client
        self.store = store
    }

    /// The last answer kept on the device, without the network.
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        store.read(screen.key).flatMap { try? decode(Value.self, $0.body) }
    }

    /// The current answer, stored for the next launch.
    public func load<Value>(_ screen: Screen<Value>) async throws(LoadError) -> Value {
        let snapshot = store.read(screen.key)
        let kept = snapshot.flatMap { try? decode(Value.self, $0.body) }
        let etag = kept == nil ? nil : snapshot?.etag

        let response = try await get(screen.path, ifNoneMatch: etag)
        if response.isNotModified {
            if let kept { return kept }
            // A 304 we didn't ask for (no usable snapshot): ask in full.
            store.remove(screen.key)
            return try fresh(screen, await get(screen.path, ifNoneMatch: nil))
        }
        return try fresh(screen, response)
    }

    // MARK: Private

    private func get(_ path: String, ifNoneMatch: String?) async throws(LoadError) -> APIResponse {
        do {
            return try await client.get(path, ifNoneMatch: ifNoneMatch)
        } catch {
            throw .api(error)
        }
    }

    private func fresh<Value>(_ screen: Screen<Value>, _ response: APIResponse) throws(LoadError) -> Value {
        guard let value = try? decode(Value.self, response.body) else {
            throw .undecodable
        }
        store.write(Snapshot(body: response.body, etag: response.etag), for: screen.key)
        return value
    }

    private func decode<Value: Decodable>(_ type: Value.Type, _ data: Data) throws -> Value {
        try JSONDecoder().decode(type, from: data)
    }
}
