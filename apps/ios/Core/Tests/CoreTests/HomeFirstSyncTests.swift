@testable import Core
import Foundation
import Testing

/// Home while a first sync runs: every return reads it again, until the
/// answer says it's done (owner, 28 Dec: "netflix sync is done but still
/// see this").
@MainActor
struct HomeFirstSyncTests {
    /// The member's Home with the run under way, and once it's done
    private func answers() throws -> (running: Data, done: Data) {
        let running = try Contract.data("app/home-me/member-first-sync.json")
        var object = try #require(try JSONSerialization.jsonObject(with: running) as? [String: Any])
        var strip = try #require(object["syncStrip"] as? [String: Any])
        strip["count"] = 12
        strip["kind"] = "first-done"
        strip["running"] = NSNull()
        object["syncStrip"] = strip
        return (running, try JSONSerialization.data(withJSONObject: object))
    }

    private func answer(_ h: Harness, with body: Data) async {
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/home/me" ? (200, [:], body) : (404, [:], Data())
        }
    }

    private func reads(_ h: Harness) async -> Int {
        await h.server.requests(to: "/api/app/home/me").count
    }

    @Test func aReturnWhileItRunsReadsHomeAgainUntilItsDone() async throws {
        let h = Harness()
        try await h.signIn()
        let (running, done) = try answers()
        await answer(h, with: running)
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        #expect(model.homeViewer.homeMe?.syncStrip?.kind == .running)

        await answer(h, with: done)
        await model.homeViewer.load(model: model, region: "GB")
        #expect(model.homeViewer.homeMe?.syncStrip?.kind == .firstDone, "a return kept the run that has ended")

        let settled = await reads(h)
        await model.homeViewer.load(model: model, region: "GB")
        #expect(await reads(h) == settled, "once done, Home keeps its answer as ever")
    }

    /// What it marked watched is in the Library too, whose pages were read
    /// before it: they read again when they next show
    @Test func itsEndMakesTheLibrarysPagesReadAgain() async throws {
        let h = Harness()
        try await h.signIn()
        let (running, done) = try answers()
        await answer(h, with: running)
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        let before = model.profileStore.mutationGeneration
        await model.homeViewer.load(model: model, region: "GB", force: true)
        #expect(model.profileStore.mutationGeneration == before, "it still runs")

        await answer(h, with: done)
        await model.homeViewer.load(model: model, region: "GB", force: true)
        #expect(model.profileStore.mutationGeneration > before)
    }

    /// The same end seen on Connected apps, any run's
    @Test func anEndSeenOnConnectedAppsMakesThemReadAgainToo() async throws {
        let model = Harness().model()
        let before = model.profileStore.mutationGeneration
        model.connectionRunEnded()
        #expect(model.profileStore.mutationGeneration > before)
    }
}
