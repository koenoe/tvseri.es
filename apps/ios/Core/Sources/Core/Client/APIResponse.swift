import Foundation

/// A successful answer: a 2xx with its body, or a 304 (nothing changed since
/// the ETag sent), which is a success with no body.
public struct APIResponse: Sendable, Equatable {
    public var status: Int
    public var body: Data
    public var etag: String?

    public var isNotModified: Bool { status == 304 }
}
