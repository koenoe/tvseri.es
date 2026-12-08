import Core
import Foundation
import Testing

/// The one cache: the last answer per screen with its ETag, painted first and
/// revalidated with `If-None-Match`.
struct ScreenLoaderTests {
    private struct Greeting: Decodable, Sendable, Equatable {
        let text: String
    }

    private let screen = Screen<Greeting>(key: "greeting", path: "/api/app/greeting")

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

    @Test func removeAllForgetsEverySnapshot() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"text":"hello"}"#.utf8)) }
        let (loader, store) = loader(h)
        _ = try await loader.load(screen)

        store.removeAll()

        #expect(loader.stored(screen) == nil)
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
        try await Task.sleep(for: .milliseconds(15))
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
}
