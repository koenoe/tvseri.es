import Core
import Foundation
import Testing

/// Continue watching's words come from the server (`contract/app/home-me`,
/// written by the web's route test from the web's own formatters,
/// `upNextCopy` and `syncNoteWords`): the card's pill per series, and the
/// title row's sync note with where it leads. The app joins the note's parts
/// and writes its clock, and words an In progress row's synced line from its
/// service and instant by the `syncedWhen` rule, as the day depends on now.
struct ContinueWatchingWordsTests {
    private func synced() throws -> HomeMe {
        try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member-synced.json"))
    }

    // MARK: - The pill and the row's line

    @Test func thePillAndTheRowSayWhatTheWebsCardAndRowSay() throws {
        let items = try #require(try synced().continueWatching?.items)
        let now = Date(timeIntervalSince1970: 1_794_398_400) // Nov 11, 2026, noon UTC

        // synced from BBC iPlayer last night: the service and the night
        #expect(items[0].lastWatchedLine(now: now) == "S01E01 · BBC iPlayer, last night")
        // synced from Netflix three days ago: the row names the weekday
        #expect(items[1].recentSyncLine(now: now) == "Netflix, Sun")
        #expect(items[1].recentSyncService == "Netflix")
        // the next day the kept answer says the day it is then
        #expect(items[1].recentSyncLine(now: now.addingTimeInterval(86_400)) == "Netflix, Sun")
        #expect(items[0].recentSyncLine(now: now.addingTimeInterval(86_400)) == "BBC iPlayer, Tue")
        // marked here: the pill says when, the row nothing
        #expect(items[2].lastWatchedLine(now: now) == "Last watched S01E01 yesterday")
        #expect(items[2].recentSyncLine(now: now) == nil)
    }

    @Test func anAnswerWithoutTheWordsStillSaysWhenItWasWatched() throws {
        let item = try Fixture.decode(HomeMe.self, "app/home-me/member-synced.json") { object in
            var continueWatching = object["continueWatching"] as! [String: Any]
            var items = continueWatching["items"] as! [[String: Any]]
            items[0]["lastWatchedLabel"] = nil
            items[0]["recentSyncAt"] = nil
            items[0]["lastWatchedAt"] = 1_794_398_400_000.0 - 86_400_000
            continueWatching["items"] = items
            object["continueWatching"] = continueWatching
        }.continueWatching?.items.first
        let now = Date(timeIntervalSince1970: 1_794_398_400)

        #expect(item?.lastWatchedLine(now: now) == "Last watched S01E01 yesterday")
        #expect(item?.recentSyncLine(now: now) == nil)
    }

    // MARK: - The sync note

    @Test func lastNightsEpisodesFromOneServiceLeadToItsHistory() throws {
        let note = try #require(try synced().syncNote)

        #expect(note.tone == .calm)
        #expect(note.text(in: .gmt) == "Last night · 1 episode from BBC iPlayer")
        #expect(note.parts.map(\.kind) == [.text, .sep, .strong, .text])
        #expect(note.destination == .history(from: .bbcSync))
    }

    @Test func noNoteWhenTheServerHasNothingToSay() throws {
        let member = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        #expect(member.syncNote == nil)
    }

    @Test func aQuietSyncIsWrittenOnTheDevicesClock() throws {
        let note = try Self.note(#"""
        {"history":{"from":null},"href":"/u/alex/history","parts":[
          {"at":null,"kind":"text","text":"Synced "},
          {"at":1796706720000,"kind":"clock","text":""},
          {"at":null,"kind":"sep","text":" · "},
          {"at":null,"kind":"text","text":"nothing new"}],"tone":"calm"}
        """#)

        // Dec 8, 2026, 05:12 UTC
        #expect(note.text(in: .gmt) == "Synced 05:12 · nothing new")
        #expect(note.text(in: TimeZone(identifier: "Europe/Amsterdam")!) == "Synced 06:12 · nothing new")
        #expect(note.destination == .history(from: nil))
    }

    @Test func aServiceThatNeedsYouLeadsToTheWeb() throws {
        let note = try Self.note(#"""
        {"history":null,"href":"/settings/connected-apps?app=netflix","parts":[
          {"at":null,"kind":"strong","text":"Netflix signed you out"},
          {"at":null,"kind":"sep","text":" · "},
          {"at":null,"kind":"text","text":"reconnect"}],"tone":"need"}
        """#)

        #expect(note.tone == .need)
        #expect(note.text(in: .gmt) == "Netflix signed you out · reconnect")
        #expect(note.destination == .web(path: "/settings/connected-apps?app=netflix"))
    }

    @Test func aPartOfANewKindIsLeftOut() throws {
        let future = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app-future/home-me/new-fields.json"))
        let note = try #require(future.syncNote)

        #expect(note.text(in: .gmt) == "Last night · 1 episode from BBC iPlayer")
    }

    private static func note(_ json: String) throws -> HomeMe.SyncNote {
        try JSONDecoder().decode(HomeMe.SyncNote.self, from: Data(json.utf8))
    }
}
