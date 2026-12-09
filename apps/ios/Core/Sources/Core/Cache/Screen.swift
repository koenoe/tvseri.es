import Foundation

/// One screen's answer: where it comes from, who may read it, and the key
/// its snapshot is kept under.
public struct Screen<Value: Decodable & Sendable>: Sendable {
    public let key: String
    public let path: String
    public let access: APIClient.Access
    /// The query string's names and values.
    public let queryItems: [URLQueryItem]

    public init(key: String, path: String, access: APIClient.Access = .member, query: KeyValuePairs<String, String> = [:]) {
        self.key = key
        self.path = path
        self.access = access
        self.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
    }

    public init(key: String, path: String, access: APIClient.Access = .member, queryItems: [URLQueryItem]) {
        self.key = key
        self.path = path
        self.access = access
        self.queryItems = queryItems
    }
}
