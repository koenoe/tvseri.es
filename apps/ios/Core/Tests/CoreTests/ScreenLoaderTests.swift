@testable import Core
import Foundation
import Synchronization
import Testing

/// The one cache: the last answer per screen with its ETag, painted first and
/// revalidated with `If-None-Match`.
struct ScreenLoaderTests {
    private struct Greeting: Decodable, Sendable, Equatable {
        let text: String
    }

    private let screen = Screen<Greeting>(key: "greeting", path: "/api/app/greeting")

    /// A greeting that counts how often it is decoded
    private struct CountedGreeting: Decodable, Sendable {
        static let decodes = Mutex(0)
        let text: String

        init(from decoder: any Decoder) throws {
            Self.decodes.withLock { $0 += 1 }
            text = try decoder.container(keyedBy: CodingKeys.self).decode(String.self, forKey: .text)
        }

        private enum CodingKeys: String, CodingKey { case text }
    }

    private func loader(_ h: Harness) -> (ScreenLoader, FileSnapshotStore) {
        let store = FileSnapshotStore(directory: FileManager.default.temporaryDirectory.appending(path: "snapshots-\(UUID().uuidString)"))
        return (ScreenLoader(client: h.client, store: store), store)
    }

    @Test func aFirstLoadAsksWithoutAnETagAndStoresTheAnswer() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, _) = loader(h)
        #expect(loader.stored(screen) == nil)

        let greeting = try await loader.load(screen)

        #expect(greeting == Greeting(text: "hello"))
        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == nil)
        #expect(loader.stored(screen) == Greeting(text: "hello"))
    }

    @Test func a304PaintsTheStoredSnapshotNeverAnError() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, _) = loader(h)
        _ = try await loader.load(screen)

        await h.server.answerAPI { _ in (304, ["ETag": #""v1""#], Data()) }
        let greeting = try await loader.load(screen)

        #expect(greeting == Greeting(text: "hello"))
        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == #""v1""#)
    }

    /// A poll of an unchanged page costs no body and no decode: the value
    /// decoded before comes back as it is.
    @Test func a304HandsBackTheDecodedAnswerWithoutDecodingAgain() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, _) = loader(h)
        let counted = Screen<CountedGreeting>(key: "counted", path: "/api/app/greeting")
        _ = try await loader.load(counted)
        let decodes = CountedGreeting.decodes.withLock { $0 }

        await h.server.answerAPI { _ in (304, ["ETag": #""v1""#], Data()) }
        let again = try await loader.load(counted, joining: false)
        _ = try await loader.load(counted, joining: false)

        #expect(again.text == "hello")
        #expect(CountedGreeting.decodes.withLock { $0 } == decodes)
        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == #""v1""#)
    }

    @Test func aChangedAnswerReplacesTheSnapshotAndItsETag() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, _) = loader(h)
        _ = try await loader.load(screen)

        await h.server.answerAPI { _ in (200, ["ETag": #""v2""#], Data(#"{"text":"again"}"#.utf8)) }
        _ = try await loader.load(screen)
        await h.server.answerAPI { _ in (304, [:], Data()) }
        let greeting = try await loader.load(screen)

        #expect(greeting == Greeting(text: "again"))
        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == #""v2""#)
    }

    @Test func a304WithoutAUsableSnapshotAsksAgainWithoutTheETag() async throws {
        let h = Harness()
        try await h.signIn()
        let (loader, store) = loader(h)
        // A snapshot an older build wrote in a shape this one can't read.
        store.write(Snapshot(body: Data(#"{"old":true}"#.utf8), etag: #""v0""#), for: screen.key)
        await h.server.answerAPI { request in
            request.value(forHTTPHeaderField: "If-None-Match") == nil
                ? (200, ["ETag": #""v1""#], Data(#"{"text":"fresh"}"#.utf8))
                : (304, [:], Data())
        }

        let greeting = try await loader.load(screen)

        #expect(greeting == Greeting(text: "fresh"))
        #expect(loader.stored(screen) == Greeting(text: "fresh"))
    }

    @Test func aFailedLoadKeepsTheSnapshotToPaint() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, _) = loader(h)
        _ = try await loader.load(screen)

        await h.server.failAPI(with: URLError(.notConnectedToInternet))
        await #expect(throws: LoadError.api(.transport(.notConnectedToInternet))) {
            try await loader.load(screen)
        }
        #expect(loader.stored(screen) == Greeting(text: "hello"))
    }

    @Test func endingTheSessionForgetsEverySnapshotInMemoryAndOnDisk() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, store) = loader(h)
        _ = try await loader.load(screen)

        loader.endSession()

        #expect(loader.stored(screen) == nil)
        #expect(store.read(screen.key) == nil)
    }

    @Test func storedKeepsTheDecodedAnswerInMemorySoABodyMayAskForIt() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, store) = loader(h)
        _ = try await loader.load(screen)

        // Gone from the disk behind the loader's back: memory still answers.
        store.remove(screen.key)
        #expect(loader.stored(screen) == Greeting(text: "hello"))

        // The loader's own remove forgets both.
        loader.remove(screen)
        #expect(loader.stored(screen) == nil)
    }

    @Test func aDiskSnapshotIsDecodedOnceThenServedFromMemory() async throws {
        let h = Harness()
        let (loader, store) = loader(h)
        store.write(Snapshot(body: Data(#"{"text":"kept"}"#.utf8), etag: nil), for: screen.key)

        #expect(loader.stored(screen) == Greeting(text: "kept"))
        store.remove(screen.key)
        #expect(loader.stored(screen) == Greeting(text: "kept"))
    }

    @Test func aMissIsRememberedUntilAnAnswerArrives() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, _) = loader(h)

        #expect(loader.stored(screen) == nil)
        _ = try await loader.load(screen)

        #expect(loader.stored(screen) == Greeting(text: "hello"))
    }

    @Test func aPageThatDoesntPersistNeverReachesTheDisk() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], Data(#"{"text":"page 2"}"#.utf8)) }
        let (loader, store) = loader(h)
        let page = Screen<Greeting>(key: "greeting|cursor-2", path: "/api/app/greeting", persists: false)

        #expect(try await loader.load(page) == Greeting(text: "page 2"))
        _ = try await loader.load(page)

        #expect(store.read(page.key) == nil)
        #expect(loader.stored(page) == nil)
        // Never revalidated either: nothing kept to revalidate.
        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == nil)
    }

    @Test func theMemoryCacheDropsTheLeastRecentlyUsedAnswer() {
        var cache = LRUCache<String, Int>(capacity: 2)
        cache.set(1, for: "a")
        cache.set(2, for: "b")
        _ = cache.value(for: "a")
        cache.set(3, for: "c")

        #expect(cache.value(for: "b") == nil)
        #expect(cache.value(for: "a") == 1)
        #expect(cache.value(for: "c") == 3)
        #expect(cache.count == 2)
    }

    @Test func concurrentLoadsForTheSameScreenShareOneRequest() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.onAPIRequest {
            try? await Task.sleep(for: .milliseconds(30))
        }
        await h.server.answerAPI { _ in
            (200, ["ETag": #""v1""#], Data(#"{"text":"shared"}"#.utf8))
        }
        let (loader, _) = loader(h)
        let before = await h.server.requests.count

        async let first = loader.load(screen)
        async let second = loader.load(screen)
        let (a, b) = try await (first, second)

        #expect(a == Greeting(text: "shared"))
        #expect(b == Greeting(text: "shared"))
        let after = await h.server.requests.count
        #expect(after - before == 1)
    }

    @Test func cancellingAllWaitersCancelsInFlightWorkCooperatively() async throws {
        let h = Harness()
        try await h.signIn()
        let entered = ManualGate()
        await h.server.onAPIRequest {
            await entered.wait()
            try? await Task.sleep(for: .seconds(5))
        }
        await h.server.answerAPI { _ in
            (200, ["ETag": #""v1""#], Data(#"{"text":"late"}"#.utf8))
        }
        let (loader, _) = loader(h)

        let task = Task {
            try await loader.load(screen)
        }
        await entered.waitUntilEntered()
        task.cancel()
        await entered.release()

        let outcome = await task.result
        #expect(throws: Error.self) {
            _ = try outcome.get()
        }
        #expect(loader.stored(screen) == nil)
    }

    /// 577b8481c: a late answer brought an ended session back to the disk.
    @Test func endSessionCancelsInFlightMemberLoadAndBlocksLateDiskWrite() async throws {
        let h = Harness()
        try await h.signIn()
        let entered = ManualGate()
        await h.server.onAPIRequest {
            await entered.wait()
        }
        await h.server.answerAPI { _ in
            (200, ["ETag": #""v1""#], Data(#"{"text":"private"}"#.utf8))
        }
        let (loader, _) = loader(h)

        let task = Task {
            try await loader.load(screen)
        }
        await entered.waitUntilEntered()
        loader.endSession()
        await entered.release()

        let outcome = await task.result
        #expect(throws: LoadError.api(.transport(.cancelled))) {
            _ = try outcome.get()
        }
        #expect(loader.stored(screen) == nil)
    }

    @Test func cancellingOneSharedWaiterUnblocksItWhilePeerWaiterSucceeds() async throws {
        let h = Harness()
        try await h.signIn()
        let entered = ManualGate()
        await h.server.onAPIRequest {
            await entered.wait()
        }
        await h.server.answerAPI { _ in
            (200, ["ETag": #""v1""#], Data(#"{"text":"shared"}"#.utf8))
        }
        let (loader, _) = loader(h)

        let peer = Task { try await loader.load(screen) }
        await entered.waitUntilEntered()
        let cancelled = Task { try await loader.load(screen) }
        try await waitUntil { loader.waiterCount(screen) == 2 }
        cancelled.cancel()

        // Cancelled caller unblocks immediately before the HTTP request returns.
        let cancelledOutcome = await cancelled.result
        #expect(throws: LoadError.api(.transport(.cancelled))) {
            _ = try cancelledOutcome.get()
        }

        await entered.release()
        let peerValue = try await peer.value
        #expect(peerValue == Greeting(text: "shared"))
    }
    @Test func aLoadAfterEndSessionResumesTheEndedSessionsWaitersInsteadOfOrphaningThem() async throws {
        let h = Harness()
        try await h.signIn()
        let entered = ManualGate()
        await h.server.onAPIRequest {
            await entered.wait()
        }
        await h.server.answerAPI { _ in
            (200, ["ETag": #""v1""#], Data(#"{"text":"next"}"#.utf8))
        }
        let (loader, _) = loader(h)
        let settled = Settled()

        let ended = Task {
            let outcome = await Task { try await loader.load(screen) }.result
            await settled.mark()
            return outcome
        }
        await entered.waitUntilEntered()
        loader.endSession()
        // The ended session's request is still held at the server: a new
        // load of the same key replaces its entry.
        let next = Task { try await loader.load(screen) }

        let deadline = ContinuousClock.now + .seconds(2)
        while await !settled.done, ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect(await settled.done)
        await entered.release()
        if await settled.done {
            let outcome = await ended.value
            #expect(throws: LoadError.api(.transport(.cancelled))) {
                _ = try outcome.get()
            }
        }
        #expect(try await next.value == Greeting(text: "next"))
    }

    @Test func aLoadThatMayNotJoinAsksAgainAndALateOlderAnswerNeverOverwritesIt() async throws {
        let h = Harness()
        try await h.signIn()
        let older = ManualGate()
        let newer = ManualGate()
        let arrivals = Counter()
        await h.server.onAPIRequest {
            if arrivals.next() == 1 {
                await older.wait()
            } else {
                await newer.wait()
            }
        }
        let answers = Counter()
        await h.server.answerAPI { _ in
            let n = answers.next()
            return (200, ["ETag": "\"v\(n)\""], Data(#"{"text":"answer \#(n)"}"#.utf8))
        }
        let (loader, _) = loader(h)

        // A read that left before a write…
        let before = Task { try await loader.load(screen) }
        await older.waitUntilEntered()
        // …and the reload after it, which must not share that read.
        let after = Task { try await loader.load(screen, joining: false) }
        await newer.waitUntilEntered()

        await newer.release()
        #expect(try await after.value == Greeting(text: "answer 1"))
        await older.release()
        #expect(try await before.value == Greeting(text: "answer 2"))
        #expect(loader.stored(screen) == Greeting(text: "answer 1"))
    }
}

private actor Settled {
    private(set) var done = false
    func mark() { done = true }
}

private final class Counter: Sendable {
    private let value = Mutex(0)
    func next() -> Int {
        value.withLock { v in
            v += 1
            return v
        }
    }
}
