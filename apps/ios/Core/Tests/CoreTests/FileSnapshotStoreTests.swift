@testable import Core
import Foundation
import Testing

/// Where the screens' last answers are kept on the device
struct FileSnapshotStoreTests {
    private let caches = URL.temporaryDirectory.appending(path: "caches-\(UUID().uuidString)")
    private let lasting = URL.temporaryDirectory.appending(path: "lasting-\(UUID().uuidString)")
    private let snapshot = Snapshot(body: Data("{}".utf8), etag: "1")

    /// The system purged Caches: a launch offline still opens on Home
    @Test func whatTheAppOpensOnOutlivesAPurge() throws {
        let store = FileSnapshotStore(directory: caches, lasting: lasting)
        for key in ["home", "home-me-GB", "me", "discover-GB", "series-1399-GB"] { store.write(snapshot, for: key) }
        try FileManager.default.removeItem(at: caches)

        for key in ["home", "home-me-GB", "me", "discover-GB"] { #expect(store.read(key) != nil, "\(key) went with the purge") }
        #expect(store.read("series-1399-GB") == nil)
        #expect(try lasting.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
    }

    /// One kept by a build before still reads, and sign-out leaves neither
    @Test func theOldPlaceIsReadAndClearedWithTheNew() {
        FileSnapshotStore(directory: caches).write(snapshot, for: "home")
        let store = FileSnapshotStore(directory: caches, lasting: lasting)
        #expect(store.read("home") != nil)

        store.write(snapshot, for: "home")
        store.remove("home")
        #expect(store.read("home") == nil)

        store.write(snapshot, for: "me")
        store.removeAll()
        #expect(store.read("me") == nil)
    }
}
