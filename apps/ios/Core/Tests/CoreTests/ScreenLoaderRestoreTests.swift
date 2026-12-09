import Core
import Foundation
import Synchronization
import Testing

/// The kept answer reaches a first frame without the main thread touching
/// the disk, and a public answer stands a short while without asking again.
/// Serialized: the thread record is shared.
@MainActor
@Suite(.serialized)
struct ScreenLoaderRestoreTests {
    /// Whether each disk read and each decode ran on the main thread.
    private final class Threads: Sendable {
        private let reads = Mutex<[Bool]>([])
        private let decodes = Mutex<[Bool]>([])
        func read() { reads.withLock { $0.append(pthread_main_np() != 0) } }
        func decode() { decodes.withLock { $0.append(pthread_main_np() != 0) } }
        var readsOnMain: [Bool] { reads.withLock { $0 } }
        var decodesOnMain: [Bool] { decodes.withLock { $0 } }
    }

    nonisolated private static let threads = Threads()

    private struct Recorded: Decodable, Sendable, Equatable {
        let text: String

        init(from decoder: any Decoder) throws {
            ScreenLoaderRestoreTests.threads.decode()
            text = try decoder.container(keyedBy: Keys.self).decode(String.self, forKey: .text)
        }

        private enum Keys: String, CodingKey { case text }
    }

    private final class RecordingStore: SnapshotStore {
        let inner = FileSnapshotStore(directory: FileManager.default.temporaryDirectory.appending(path: "snapshots-\(UUID().uuidString)"))
        let threads: Threads
        init(_ threads: Threads) { self.threads = threads }
        func read(_ key: String) -> Snapshot? {
            threads.read()
            return inner.read(key)
        }
        func write(_ snapshot: Snapshot, for key: String) { inner.write(snapshot, for: key) }
        func remove(_ key: String) { inner.remove(key) }
        func removeAll() { inner.removeAll() }
    }

    /// A clock the test moves by hand.
    private final class Clock: Sendable {
        private let instant = Mutex(ContinuousClock.now)
        var now: ContinuousClock.Instant { instant.withLock { $0 } }
        func advance(by duration: Duration) { instant.withLock { $0 += duration } }
    }

    @Test func aRestoreReadsAndDecodesOffTheMainThreadAndABodyReadsOnlyMemory() async throws {
        let h = Harness()
        let store = RecordingStore(Self.threads)
        let key = "recorded-\(UUID().uuidString)"
        let screen = Screen<Recorded>(key: key, path: "/api/app/recorded")
        store.write(Snapshot(body: Data(#"{"text":"kept"}"#.utf8), etag: nil), for: key)
        let loader = ScreenLoader(client: h.client, store: store)
        let readsBefore = Self.threads.readsOnMain.count
        let decodesBefore = Self.threads.decodesOnMain.count

        #expect(loader.cached(screen) == nil)
        #expect(Self.threads.readsOnMain.count == readsBefore, "a body's read never touches the disk")

        let restored = await loader.restore(screen)

        #expect(restored?.text == "kept")
        #expect(Self.threads.readsOnMain.dropFirst(readsBefore) == [false])
        #expect(Self.threads.decodesOnMain.dropFirst(decodesBefore) == [false])
        #expect(loader.cached(screen)?.text == "kept")
        #expect(Self.threads.readsOnMain.count == readsBefore + 1)
    }

    @Test func aPublicAnswerStandsForTheFreshnessWindow() async throws {
        let h = Harness()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"hello"}"#.utf8)) }
        let clock = Clock()
        let store = FileSnapshotStore(directory: FileManager.default.temporaryDirectory.appending(path: "snapshots-\(UUID().uuidString)"))
        let loader = ScreenLoader(client: h.client, store: store, now: { clock.now })
        let screen = Screen<Recorded>(key: "public", path: "/api/app/public", access: .public)

        _ = try await loader.load(screen)
        clock.advance(by: ScreenLoader.publicFreshness - .seconds(1))
        _ = try await loader.load(screen)
        #expect(await h.server.requests.count == 1)

        clock.advance(by: .seconds(2))
        _ = try await loader.load(screen)
        #expect(await h.server.requests.count == 2)
    }

    @Test func aReloadAfterAWriteAndAMembersAnswerAlwaysAsk() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"text":"hello"}"#.utf8)) }
        let store = FileSnapshotStore(directory: FileManager.default.temporaryDirectory.appending(path: "snapshots-\(UUID().uuidString)"))
        let loader = ScreenLoader(client: h.client, store: store)
        let open = Screen<Recorded>(key: "public", path: "/api/app/public", access: .public)
        let member = Screen<Recorded>(key: "member", path: "/api/app/member")

        _ = try await loader.load(open)
        _ = try await loader.load(open, joining: false)
        _ = try await loader.load(member)
        _ = try await loader.load(member)

        #expect(await h.server.requests.count == 4)
    }

    @Test func aPublicAnswerEvictedIsAskedAgain() async throws {
        let h = Harness()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"text":"hello"}"#.utf8)) }
        let store = FileSnapshotStore(directory: FileManager.default.temporaryDirectory.appending(path: "snapshots-\(UUID().uuidString)"))
        let loader = ScreenLoader(client: h.client, store: store)
        let screen = Screen<Recorded>(key: "public", path: "/api/app/public", access: .public)

        _ = try await loader.load(screen)
        loader.remove(screen)
        _ = try await loader.load(screen)

        #expect(await h.server.requests.count == 2)
    }
}
