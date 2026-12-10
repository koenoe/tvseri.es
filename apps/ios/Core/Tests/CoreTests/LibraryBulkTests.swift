@testable import Core
import Foundation
import Synchronization
import Testing

/// A shelf's bulk action (the bar's one button) and Stop all, as the web's
/// `bulk.ts`: one write, one toast in the web's words (`copy.ts`
/// `BULK_DONE`), and an Undo that sends the reverse write for the series it
/// covered, where the app's route can put them back as they were.
@MainActor
struct LibraryBulkTests {
    private struct Sent: Equatable {
        let action: String
        let seriesIds: [Int]
    }

    /// What the server was sent, in order.
    private final class Recorder: Sendable {
        let sent = Mutex([Sent]())
    }

    /// A server that answers every bulk write in full and keeps what it was sent.
    private func server(_ h: Harness) async throws -> Recorder {
        let template = try String(decoding: Contract.data("app/profile-bulk/favourites-add.json"), as: UTF8.self)
        let recorder = Recorder()
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/me/library/bulk",
                  let body = try? JSONSerialization.jsonObject(with: request.httpBody ?? Data()) as? [String: Any],
                  let action = body["action"] as? String,
                  let ids = body["seriesIds"] as? [Int]
            else { return (404, [:], Data()) }
            recorder.sent.withLock { $0.append(Sent(action: action, seriesIds: ids)) }
            let answer = template.replacingOccurrences(of: #""updatedCount": 1"#, with: #""updatedCount": \#(ids.count)"#)
            return (200, [:], Data(answer.utf8))
        }
        return recorder
    }

    @Test(arguments: [
        (ProfileLibrary.BulkActionKind.stop, "Stopped 2 series", "unstop"),
        (.resume, "Watching 2 series again", "stop"),
        (.favouritesAdd, "Added 2 series to your favourites", "favourites-remove"),
    ])
    func aBulkSaysWhatItDidAndItsUndoSendsTheReverse(
        _ action: ProfileLibrary.BulkActionKind,
        _ message: String,
        _ reverse: String
    ) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let recorder = try await server(h)
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(action, seriesIds: [11, 12], model: model))
        #expect(outcome.message == message)
        #expect(!outcome.isError)
        let undo = try #require(outcome.undo)

        #expect(await session.undoBulk(undo, model: model))
        #expect(recorder.sent.withLock { $0 } == [
            Sent(action: action.rawValue, seriesIds: [11, 12]),
            Sent(action: reverse, seriesIds: [11, 12]),
        ])
    }

    /// The app's route re-adds with today's date (it takes ids, not the web's
    /// `addedAt`), so a removal's Undo would move each series to the top of
    /// its shelf: no Undo until the route takes the dates.
    @Test(arguments: [
        (ProfileLibrary.BulkActionKind.watchlistRemove, "Removed 2 series from your watchlist"),
        (.favouritesRemove, "Removed 2 series from your favourites"),
    ])
    func aRemovalTheRouteCantPutBackHasNoUndo(_ action: ProfileLibrary.BulkActionKind, _ message: String) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        _ = try await server(h)
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(action, seriesIds: [11, 12], model: model))
        #expect(outcome.message == message)
        #expect(outcome.undo == nil)
    }

    /// As the web's `toWrite`: an add leaves out the series already on the
    /// list, so it never restamps them and its Undo never takes them off.
    @Test func anAddSkipsWhatsAlreadyOnTheListAndItsUndoLeavesThemThere() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let recorder = try await server(h)
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(.favouritesAdd, seriesIds: [11, 12], alreadyOn: [11], model: model))
        #expect(outcome.message == "Added 1 series to your favourites")
        let undo = try #require(outcome.undo)
        #expect(await session.undoBulk(undo, model: model))
        #expect(recorder.sent.withLock { $0 } == [
            Sent(action: "favourites-add", seriesIds: [12]),
            Sent(action: "favourites-remove", seriesIds: [12]),
        ])

        let none = try #require(await session.runBulk(.favouritesAdd, seriesIds: [11], alreadyOn: [11], model: model))
        #expect(none.message == "Already in your favourites")
        #expect(none.undo == nil)
        #expect(recorder.sent.withLock { $0.count } == 2)
    }

    /// The answer doesn't say which series a partial write skipped: say how
    /// many, and offer no Undo that could reverse what never changed.
    @Test func aPartialWriteSaysHowManyFailedAndHasNoUndo() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try Contract.data("app/profile-bulk/favourites-add.json")
        await h.server.answerAPI { _ in (200, [:], answer) }
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(.stop, seriesIds: [11, 12, 13], model: model))
        #expect(outcome.message == "2 couldn’t be stopped")
        #expect(outcome.isError)
        #expect(outcome.undo == nil)
    }
}
