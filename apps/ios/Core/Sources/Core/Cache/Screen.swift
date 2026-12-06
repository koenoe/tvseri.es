/// One screen's answer: where it comes from, who may read it, and the key
/// its snapshot is kept under.
public struct Screen<Value: Decodable & Sendable>: Sendable {
    public let key: String
    public let path: String
    public let access: APIClient.Access

    public init(key: String, path: String, access: APIClient.Access = .member) {
        self.key = key
        self.path = path
        self.access = access
    }
}
