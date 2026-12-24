import Foundation

/// Snapshots as files in a directory: Caches in the app, which the system
/// may purge. What the app opens on is in `lasting` instead, which it never
/// does: purged, a launch offline had no Home to show (owner, 19 Dec).
public final class FileSnapshotStore: SnapshotStore {
    private let directory: URL
    private let lasting: URL?

    public init(directory: URL, lasting: URL? = nil) {
        self.directory = directory
        self.lasting = lasting
    }

    /// `Library/Caches/Snapshots` in the app's container, the pages it opens
    /// on in `Library/Application Support/Snapshots`
    public static func app() -> FileSnapshotStore {
        FileSnapshotStore(
            directory: URL.cachesDirectory.appending(path: "Snapshots", directoryHint: .isDirectory),
            lasting: URL.applicationSupportDirectory.appending(path: "Snapshots", directoryHint: .isDirectory)
        )
    }

    /// The tabs' first pages and what draws them: a handful, so they never
    /// grow. Series, people and the rest stay purgeable
    private static func lasts(_ key: String) -> Bool {
        ["app-config", "content-scenes", "home", "me"].contains(key) || key.hasPrefix("home-me-") || key.hasPrefix("discover-")
    }

    public func read(_ key: String) -> Snapshot? {
        guard let data = try? Data(contentsOf: file(key)) else { return nil }
        return try? PropertyListDecoder().decode(Snapshot.self, from: data)
    }

    public func write(_ snapshot: Snapshot, for key: String) {
        let encoder = PropertyListEncoder()
        encoder.outputFormat = .binary
        guard let data = try? encoder.encode(snapshot) else { return }
        var place = place(of: key)
        try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
        if place == lasting {
            // The server has it all: nothing for a backup
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try? place.setResourceValues(values)
        }
        try? data.write(to: file(key), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    public func remove(_ key: String) {
        try? FileManager.default.removeItem(at: file(key))
    }

    public func removeAll() {
        try? FileManager.default.removeItem(at: directory)
        if let lasting { try? FileManager.default.removeItem(at: lasting) }
    }

    private func place(of key: String) -> URL {
        guard let lasting, Self.lasts(key) else { return directory }
        return lasting
    }

    private func file(_ key: String) -> URL {
        // Keys are ours ("me", "series-1399"); anything else is made safe.
        let safe = key.map { $0.isLetter || $0.isNumber || $0 == "-" ? $0 : "_" }
        return place(of: key).appending(path: "\(String(safe)).plist")
    }
}
