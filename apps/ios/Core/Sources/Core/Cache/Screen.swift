/// One screen's answer: where it comes from, who may read it, and the key
/// its snapshot is kept under.
public struct Screen<Value: Decodable & Sendable>: Sendable {
    public let key: String
    public let path: String
    public let access: APIClient.Access
    /// The query string's names and values (the series' `region`).
    public let query: KeyValuePairs<String, String>

    public init(key: String, path: String, access: APIClient.Access = .member, query: KeyValuePairs<String, String> = [:]) {
        self.key = key
        self.path = path
        self.access = access
        self.query = query
    }
}
