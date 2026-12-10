@testable import Core
import Foundation
import Synchronization
import Testing

/// A shelf's bulk action (the bar's one button), as the web's `bulk.ts`:
/// one write, one toast in the web's words (`copy.ts` `BULK_DONE`), an Undo
/// that sends the reverse write for the series it covered (a re-add at each
/// series' original date), and Try again for the series a partial write
/// couldn't change.
@MainActor
struct LibraryBulkTests {
    private struct Sent: Equatable {
        let action: String
        let seriesIds: [Int]
        var addedAt: [String: Int]? = nil
    }

    /// What the server was sent, in order.
    private final class Recorder: Sendable {
        let sent = Mutex([Sent]())
    }

    /// A server that keeps what it was sent and answers every bulk write in
    /// full, but for the series in `failing`, which it says failed.
    private func server(_ h: Harness, failing: Set<Int> = []) async throws -> Recorder {
        let fixture = try JSONSerialization.jsonObject(with: Contract.data("app/profile-bulk/favourites-add.json"))
        let counts = try JSONSerialization.data(withJSONObject: #require((fixture as? [String: Any])?["counts"]))
        let countsJSON = String(decoding: counts, as: UTF8.self)
        let recorder = Recorder()
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/me/library/bulk",
                  let body = try? JSONSerialization.jsonObject(with: request.httpBody ?? Data()) as? [String: Any],
                  let action = body["action"] as? String,
                  let ids = body["seriesIds"] as? [Int]
            else { return (404, [:], Data()) }
            recorder.sent.withLock {
                $0.append(Sent(action: action, seriesIds: ids, addedAt: body["addedAt"] as? [String: Int]))
            }
            let failed = ids.filter(failing.contains)
            let answer = #"{"counts":\#(countsJSON),"failed":\#(failed),"updatedCount":\#(ids.count - failed.count)}"#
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
        #expect(outcome.retry == nil)
        let undo = try #require(outcome.undo)

        #expect(await session.undoBulk(undo, model: model))
        #expect(recorder.sent.withLock { $0 } == [
            Sent(action: action.rawValue, seriesIds: [11, 12]),
            Sent(action: reverse, seriesIds: [11, 12]),
        ])
    }

    /// The web's Undo of a removal re-adds each series with its own date, so
    /// it goes back to its place on the shelf, not to the top.
    @Test(arguments: [
        (ProfileLibrary.BulkActionKind.watchlistRemove, "Removed 2 series from your watchlist", "watchlist-add"),
        (.favouritesRemove, "Removed 2 series from your favourites", "favourites-add"),
    ])
    func aRemovalsUndoReAddsEachSeriesAtItsOwnDate(
        _ action: ProfileLibrary.BulkActionKind,
        _ message: String,
        _ reverse: String
    ) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let recorder = try await server(h)
        let session = ProfileSession(username: "alex", region: "GB")
        let dates = [11: 1_794_400_000_000, 12: 1_700_000_000_000]

        let outcome = try #require(await session.runBulk(action, seriesIds: [11, 12], addedAt: dates, model: model))
        #expect(outcome.message == message)
        let undo = try #require(outcome.undo)
        #expect(await session.undoBulk(undo, model: model))

        let sent = recorder.sent.withLock { $0 }
        #expect(sent.count == 2)
        #expect(sent.last == Sent(
            action: reverse,
            seriesIds: [11, 12],
            addedAt: ["11": 1_794_400_000_000, "12": 1_700_000_000_000]
        ))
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

    /// As the web's toast after a partial write: how many failed, and Try
    /// again for those series only, with their dates.
    @Test func aPartialWriteOffersTryAgainForTheSeriesThatFailed() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let recorder = try await server(h, failing: [13])
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(
            .watchlistRemove,
            seriesIds: [11, 12, 13],
            addedAt: [11: 1, 12: 2, 13: 3],
            model: model
        ))
        #expect(outcome.message == "1 couldn’t be removed")
        #expect(outcome.isError)
        #expect(outcome.undo == nil)
        let retry = try #require(outcome.retry)
        #expect(retry == BulkWrite(action: .watchlistRemove, seriesIds: [13], addedAt: [13: 3]))

        let again = try #require(await session.runBulk(retry, model: model))
        #expect(again.message == "1 couldn’t be removed")
        #expect(recorder.sent.withLock { $0.last?.seriesIds } == [13])
    }

    /// An answer without the failed series (an older server) can't say which
    /// to try again: how many, and nothing to undo or retry.
    @Test func aPartialAnswerThatDoesntSayWhichOffersNeither() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try Contract.data("app/profile-bulk/favourites-add.json")
        let old = try #require(JSONSerialization.jsonObject(with: answer) as? [String: Any])
            .filter { $0.key != "failed" }
        let data = try JSONSerialization.data(withJSONObject: old)
        await h.server.answerAPI { _ in (200, [:], data) }
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(.stop, seriesIds: [11, 12, 13], model: model))
        #expect(outcome.message == "2 couldn’t be stopped")
        #expect(outcome.isError)
        #expect(outcome.undo == nil)
        #expect(outcome.retry == nil)
        // Which is unknown: a caller that took the rows away brings all back.
        #expect(outcome.failed == [11, 12, 13])
    }

    /// Overview's Stop all is the shelves' bulk stop (the web's
    /// `usePausedAnswers` calls the same `bulk`): the shared wording, one
    /// Undo (a bulk unstop), and the series to bring back into the lane.
    @Test func stopAllSaysItInTheSharedWordsWithOneUndo() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let recorder = try await server(h)
        let session = ProfileSession(username: "alex", region: "GB")

        let outcome = try #require(await session.runBulk(.stop, seriesIds: [11, 12], model: model))
        #expect(outcome.message == MarkingCopy.bulkDone(.stop, count: 2))
        #expect(outcome.failed.isEmpty)
        #expect(outcome.undo == BulkWrite(action: .unstop, seriesIds: [11, 12]))
        #expect(recorder.sent.withLock { $0 } == [Sent(action: "stop", seriesIds: [11, 12])])
    }

    /// A partial Stop all brings back only the rows that failed, with Try
    /// again for them; a refused one brings every row back.
    @Test func stopAllBringsBackOnlyWhatFailed() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        _ = try await server(h, failing: [12])
        let session = ProfileSession(username: "alex", region: "GB")

        let partial = try #require(await session.runBulk(.stop, seriesIds: [11, 12, 13], model: model))
        #expect(partial.message == MarkingCopy.bulkFailed(.stop, count: 1))
        #expect(partial.failed == [12])
        #expect(partial.retry == BulkWrite(action: .stop, seriesIds: [12]))

        await h.server.answerAPI { _ in (500, [:], Data()) }
        let refused = try #require(await session.runBulk(.stop, seriesIds: [11, 12], model: model))
        #expect(refused.message == MarkingCopy.errorMessage)
        #expect(refused.failed == [11, 12])
        #expect(refused.undo == nil)
    }
}
