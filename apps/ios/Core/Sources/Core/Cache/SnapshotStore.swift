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

/// Keeps one snapshot per screen key. Failures are silent: a missing snapshot
/// only means the screen paints after the network answers.
public protocol SnapshotStore: Sendable {
    func read(_ key: String) -> Snapshot?
    func write(_ snapshot: Snapshot, for key: String)
    func remove(_ key: String)
    /// Every snapshot, for sign-out and account deletion.
    func removeAll()
}
