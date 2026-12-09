import Foundation

/// One screen's answer: where it comes from, who may read it, and the key
/// its snapshot is kept under.
public struct Screen<Value: Decodable & Sendable>: Sendable {
    public let key: String
    public let path: String
    public let access: APIClient.Access
    /// The query string's names and values.
    public let queryItems: [URLQueryItem]
    /// Whether its answer is kept for the next first frame. A page after a
    /// cursor or a typed query is merged into the screen that asked for it
    /// and never painted on its own, so keeping one per cursor or per query
    /// would only grow the cache.
    public let persists: Bool

    public init(
        key: String,
        path: String,
        access: APIClient.Access = .member,
        query: KeyValuePairs<String, String> = [:],
        persists: Bool = true
    ) {
        self.key = key
        self.path = path
        self.access = access
        self.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        self.persists = persists
    }

    public init(
        key: String,
        path: String,
        access: APIClient.Access = .member,
        queryItems: [URLQueryItem],
        persists: Bool = true
    ) {
        self.key = key
        self.path = path
        self.access = access
        self.queryItems = queryItems
        self.persists = persists
    }
}
