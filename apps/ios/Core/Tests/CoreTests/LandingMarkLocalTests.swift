import Core
import Foundation
import Testing

/// What the device knows of a landing's series (`AppModel.markLocal`):
/// a press made after the landing's states were read wins over them, and
/// goes back when its write is taken back.
@MainActor
struct LandingMarkLocalTests {
    @Test func seenItOnANeverOpenedSeriesWinsOverTheRead() async throws {
        let h = Harness()
        try await h.signIn()
        let homeMe = try Contract.data("app/home-me/member.json")
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/series/4242/marks" { await gate.wait() }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me": return (200, [:], homeMe)
            case "/api/app/series/4242/marks": return (503, [:], Data(#"{"error":"Down"}"#.utf8))
            default: return (404, [:], Data())
            }
        }
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        let read = try JSONDecoder().decode(
            SeriesStates.self,
            from: Data(#"{"states":[{"seriesId":4242,"kind":"new","face":null,"next":null,"onWatchlist":false}]}"#.utf8)
        )
        #expect(MarkControlState.drawn(read[4242], local: model.markLocal(4242), seasons: "2 seasons") == .pair)

        guard case let .run(plan) = SeriesAction.markUnstartedSeries.plan() else { Issue.record("no plan"); return }
        let press = Task { await model.seriesStore.press(4242, plan) }
        await gate.waitUntilEntered()
        #expect(MarkControlState.drawn(read[4242], local: model.markLocal(4242), seasons: "2 seasons")
            == .link(label: "Finished", fact: "2 seasons", kind: .finished))

        // The write fails and is taken back: the pair again.
        await gate.release()
        _ = await press.value
        #expect(MarkControlState.drawn(read[4242], local: model.markLocal(4242), seasons: "2 seasons") == .pair)
    }

    @Test func signedOutKnowsNothing() {
        let h = Harness()
        #expect(h.model().markLocal(4242) == nil)
    }
}
