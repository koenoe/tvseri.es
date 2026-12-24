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

    /// Sign-out leaves nothing in either place.
    @Test func removeAndRemoveAllClearBothPlaces() {
        let store = FileSnapshotStore(directory: caches, lasting: lasting)
        for key in ["me", "series-1399-GB"] {
            store.write(snapshot, for: key)
            store.remove(key)
            #expect(store.read(key) == nil)
            store.write(snapshot, for: key)
        }
        store.removeAll()
        for place in [caches, lasting] { #expect(!FileManager.default.fileExists(atPath: place.path())) }
    }
}
