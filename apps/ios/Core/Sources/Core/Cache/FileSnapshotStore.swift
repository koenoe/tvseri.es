import Foundation

/// Snapshots as files in a directory (Caches in the app, so the system may
/// purge them; a purge only costs one network round trip).
public final class FileSnapshotStore: SnapshotStore {
    private let directory: URL

    public init(directory: URL) {
        self.directory = directory
    }

    /// `Library/Caches/Snapshots` in the app's container.
    public static func caches() -> FileSnapshotStore {
        FileSnapshotStore(directory: URL.cachesDirectory.appending(path: "Snapshots", directoryHint: .isDirectory))
    }

    public func read(_ key: String) -> Snapshot? {
        guard let data = try? Data(contentsOf: file(key)) else { return nil }
        return try? PropertyListDecoder().decode(Snapshot.self, from: data)
    }

    public func write(_ snapshot: Snapshot, for key: String) {
        let encoder = PropertyListEncoder()
        encoder.outputFormat = .binary
        guard let data = try? encoder.encode(snapshot) else { return }
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        try? data.write(to: file(key), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    public func remove(_ key: String) {
        try? FileManager.default.removeItem(at: file(key))
    }

    public func removeAll() {
        try? FileManager.default.removeItem(at: directory)
    }

    private func file(_ key: String) -> URL {
        // Keys are ours ("me", "series-1399"); anything else is made safe.
        let safe = key.map { $0.isLetter || $0.isNumber || $0 == "-" ? $0 : "_" }
        return directory.appending(path: "\(String(safe)).plist")
    }
}
