@testable import Core
import Foundation
import Testing

/// A page drawn from one answer (Home, Discover, a landing, a kind's index):
/// the device's copy while nothing is drawn, then the server's. It says
/// "didn't load" only when nothing came and the read wasn't called off: a
/// tab switch or a push cancels the read, and the page asks again when it
/// comes back (owner, 9 Dec: the failed state before real data loads). A
/// 404 is the page's not-found, even over a kept copy: the thing is gone.
@MainActor
struct PageLoadTests {
    private func answer(_ h: Harness) async throws {
        let hub = try Contract.data("app/discover/signed-out.json")
        await h.server.answerAPI { _ in (200, [:], hub) }
    }

    @Test func aReadCalledOffIsNotAFailure() async throws {
        let h = Harness()
        let model = h.model()
        let gate = ManualGate()
        await h.server.answerAPI { _ in (503, [:], Data()) }
        await h.server.onAPIRequest { await gate.wait() }

        var shown: [Discover] = []
        let load = Task { await model.loadPage(.discover(), showing: nil) { shown.append($0) } }
        // A page that says it's offline goes on saying so: nothing answered.
        let offline = Task { await model.loadPage(.discover(), showing: nil, failed: .offline) { shown.append($0) } }
        await gate.waitUntilEntered()
        load.cancel()
        offline.cancel()
        let failed = await load.value
        let stillOffline = await offline.value
        await gate.release()

        #expect(failed == nil)
        #expect(stillOffline == .offline)
        #expect(shown.isEmpty)
    }

    @Test func aReadThatFailsWithNothingDrawnIsAFailure() async throws {
        let h = Harness()
        let model = h.model()
        await h.server.answerAPI { _ in (503, [:], Data()) }

        let failed = await model.loadPage(.discover(), showing: nil) { _ in }

        #expect(failed == .unavailable)
    }

    @Test func noConnectionWithNothingDrawnIsOffline() async throws {
        let h = Harness()
        let model = h.model()
        await h.server.failAPI(with: URLError(.notConnectedToInternet))

        let failed = await model.loadPage(.discover(), showing: nil) { _ in }

        #expect(failed == .offline)
    }

    @Test func aMissingPageIsNotFound() async throws {
        let h = Harness()
        let model = h.model()
        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }

        let failed = await model.loadPage(.discover(), showing: nil) { _ in }

        #expect(failed == .notFound)
    }

    @Test func aPageGoneSinceItsKeptCopyIsNotFound() async throws {
        let h = Harness()
        let model = h.model()
        try await answer(h)
        let drawn = try await model.load(.discover())
        h.clock.advance(by: ScreenLoader.publicFreshness + 1)
        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }

        let failed = await model.loadPage(.discover(), showing: drawn) { _ in }

        #expect(failed == .notFound)
        #expect(model.stored(.discover()) == nil, "gone from the disk too")
    }

    @Test func aReadThatFailsOverADrawnPageKeepsIt() async throws {
        let h = Harness()
        let model = h.model()
        try await answer(h)
        let drawn = try await model.load(.discover())
        await h.server.answerAPI { _ in (503, [:], Data()) }

        var shown: [Discover] = []
        let failed = await model.loadPage(.discover(), showing: drawn) { shown.append($0) }

        #expect(failed == nil)
        #expect(shown.isEmpty)
    }

    @Test func theAnswerIsShownOnlyWhenItChanged() async throws {
        let h = Harness()
        let model = h.model()
        try await answer(h)

        var shown: [Discover] = []
        let first = await model.loadPage(.discover(), showing: nil) { shown.append($0) }
        let drawn = try #require(shown.last)
        let again = await model.loadPage(.discover(), showing: drawn) { shown.append($0) }

        #expect(first == nil && again == nil)
        #expect(shown.count == 1)
    }
}
