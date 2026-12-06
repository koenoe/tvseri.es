/// One screen's answer: where it comes from and the key its snapshot is kept
/// under.
public struct Screen<Value: Decodable & Sendable>: Sendable {
    public let key: String
    public let path: String

    public init(key: String, path: String) {
        self.key = key
        self.path = path
    }
}
