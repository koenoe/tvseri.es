@testable import Core
import Foundation
import Synchronization
import Testing

/// An answer's decode leaves the main thread, and a save that finishes there
/// after the session ended leaves nothing on the device. Serialized: the
/// thread record is shared.
@MainActor
@Suite(.serialized)
struct OffMainAnswerTests {
    private final class Threads: Sendable {
        private let decodes = Mutex<[Bool]>([])
        func decode() { decodes.withLock { $0.append(pthread_main_np() != 0) } }
        var onMain: [Bool] { decodes.withLock { $0 } }
    }

    nonisolated private static let threads = Threads()

    private struct Recorded: Decodable, Sendable, Equatable {
        let text: String

        init(from decoder: any Decoder) throws {
            OffMainAnswerTests.threads.decode()
            text = try decoder.container(keyedBy: Keys.self).decode(String.self, forKey: .text)
        }

        private enum Keys: String, CodingKey { case text }
    }

    @Test func anAnswerDecodesOffTheMainThread() async throws {
        let before = Self.threads.onMain.count
        let decoded = await decodeOffMain(Recorded.self, from: Data(#"{"text":"kept"}"#.utf8))
        #expect(try decoded.get().text == "kept")
        #expect(Self.threads.onMain.dropFirst(before) == [false])
    }

    @Test func aFailedDecodeIsTheCallersToRead() async {
        let decoded = await decodeOffMain(Recorded.self, from: Data("{}".utf8))
        #expect(throws: (any Error).self) { try decoded.get() }
    }

    @Test func aSaveFromAnEndedSessionLeavesNothing() {
        let h = Harness()
        let loader = ScreenLoader(client: h.client, store: h.snapshots)
        let screen = Screen<Recorded>(key: "kept-\(UUID().uuidString)", path: "/api/app/kept")
        let body = Data(#"{"text":"kept"}"#.utf8)

        let ended = loader.session
        loader.endSession()
        loader.save(APIResponse(status: 200, body: body, etag: nil), for: screen, session: ended)
        #expect(h.snapshots.read(screen.key) == nil)

        loader.save(APIResponse(status: 200, body: body, etag: nil), for: screen, session: loader.session)
        #expect(h.snapshots.read(screen.key)?.body == body)
    }
}
