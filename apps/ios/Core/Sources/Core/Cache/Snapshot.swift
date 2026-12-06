import Foundation

/// The last answer for a screen, as the server sent it, with its ETag.
public struct Snapshot: Codable, Sendable, Equatable {
    public var body: Data
    public var etag: String?

    public init(body: Data, etag: String?) {
        self.body = body
        self.etag = etag
    }
}
