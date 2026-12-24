@testable import Core
import Foundation
import Testing

/// The mark answer (`contract/app/series-marks`) as the store reads it, and
/// its Undo posted back exactly as the server wrote it.
struct SeriesMarkContractTests {
    private func result(_ path: String) throws -> SeriesMarkResult {
        try JSONDecoder().decode(SeriesMarkResult.self, from: Contract.data(path))
    }

    @Test(arguments: ["app", "app-future"])
    func everyMarkAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "series-marks")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(file.lastPathComponent)") {
                try JSONDecoder().decode(SeriesMarkResult.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test(arguments: ["app", "app-future"])
    func everyUndoGoesBackAsTheServerWroteIt(_ generation: String) throws {
        for file in try Contract.files(generation, "series-marks") {
            let raw = try JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any]
            guard let undo = raw?["undo"] as? [[String: Any]] else { continue }
            let decoded = try JSONDecoder().decode(SeriesMarkResult.self, from: Data(contentsOf: file)).undo
            #expect(decoded?.count == undo.count, "\(file.lastPathComponent)")
            for (command, wire) in zip(decoded ?? [], undo) {
                let sent = try JSONSerialization.jsonObject(with: JSONEncoder().encode(command)) as? NSDictionary
                // A key this build doesn't know (a later server's) is the
                // only thing that may be left behind.
                var known = wire
                known.removeValue(forKey: "tag")
                #expect(sent == known as NSDictionary, "\(file.lastPathComponent)")
            }
        }
    }

    @Test func aMarkThatEndedAStopAnswersItsUndoInOrder() throws {
        let answer = try result("app/series-marks/mark-ended-stop.json")

        #expect(answer.toast?.title == "Marked S03E05 Children · Just now · Watching again")
        #expect(answer.undo == [
            .unmarkEpisodes([Episode.Ref(seasonNumber: 3, episodeNumber: 5)]),
            .prefs(.init(paused: .some("stop"))),
        ])
        #expect(answer.placement?.series.library.watching == true)
        #expect(answer.placement?.series.upNext?.code == "S03E06")
        #expect(answer.seasons.map(\.number) == [3])
    }

    /// An Up next this build can't read is unknown, never gone: the card
    /// stays in Continue watching, and the shelves beside it still count.
    @Test func anUnreadableUpNextIsUnknownAndKeepsTheShelves() throws {
        let answer = try Fixture.markResult("mark-episodes") { object in
            var placement = object["placement"] as? [String: Any] ?? [:]
            var series = placement["series"] as? [String: Any] ?? [:]
            series["upNext"] = ["code": 306]
            placement["series"] = series
            object["placement"] = placement
        }

        let series = try #require(answer.placement?.series)
        #expect(series.upNext == nil)
        #expect(!series.factsKnown)
        #expect(series.library.watching)
    }

    @Test func anUnmarksUndoPutsTheSyncsRecordBackWhole() throws {
        let answer = try result("app/series-marks/unmark-episodes.json")

        guard case let .markEpisodes(items)? = answer.undo?.first, case let .restore(record)? = items.first?.when else {
            Issue.record("expected a restore")
            return
        }
        #expect(record.source == "netflix-sync")
        #expect(record.provider == "Netflix")
        #expect(record.importId?.hasPrefix("netflix-sync:") == true)
    }

    @Test func anUndoAnswersNoToastAndNoUndo() throws {
        let answer = try result("app/series-marks/restore.json")

        #expect(answer.toast == nil)
        #expect(answer.undo == nil)
    }

    @Test func aPressSendsTheButtonItCameFrom() throws {
        let input = SeriesMarkInput(
            .markEpisodes([.init(ref: Episode.Ref(seasonNumber: 1, episodeNumber: 2), when: .date(1_000))]),
            via: .markEpisodes(when: .weekend)
        )
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(input)) as? [String: Any]

        #expect(json?["kind"] as? String == "mark-episodes")
        let via = json?["via"] as? [String: Any]
        #expect(via?["press"] as? String == "markEpisodes")
        #expect(via?["when"] as? String == "weekend")
        #expect(via?["seasonNumber"] == nil)
    }

    @Test func aCommandWithoutAButtonSendsNoVia() throws {
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(SeriesMarkInput(.markNext))) as? [String: Any]

        #expect(json?.keys.sorted() == ["kind"])
    }
}
