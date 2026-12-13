import Core
import Foundation
import Testing

/// Continue watching's words come from the server (`contract/app/home-me`,
/// written by the web's route test from the web's own formatters,
/// `upNextCopy` and `syncNoteWords`): the card's pill and an In progress
/// row's synced line per series, and the title row's sync note with where it
/// leads. The app joins the note's parts and writes its clock; it words
/// nothing else.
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
        #expect(items[1].recentSyncLabel == "S01E01 · Netflix, Sun")
        // marked here: the pill says when, the row nothing
        #expect(items[2].lastWatchedLine(now: now) == "Last watched S01E01 yesterday")
        #expect(items[2].recentSyncLabel == nil)
    }

    @Test func anAnswerWithoutTheWordsStillSaysWhenItWasWatched() throws {
        let item = try Fixture.decode(HomeMe.self, "app/home-me/member-synced.json") { object in
            var continueWatching = object["continueWatching"] as! [String: Any]
            var items = continueWatching["items"] as! [[String: Any]]
            items[0]["lastWatchedLabel"] = nil
            items[0]["recentSyncLabel"] = nil
            items[0]["lastWatchedAt"] = 1_794_398_400_000.0 - 86_400_000
            continueWatching["items"] = items
            object["continueWatching"] = continueWatching
        }.continueWatching?.items.first
        let now = Date(timeIntervalSince1970: 1_794_398_400)

        #expect(item?.lastWatchedLine(now: now) == "Last watched S01E01 yesterday")
        #expect(item?.recentSyncLabel == nil)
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

    /// A service that needs the viewer, or a review, is seen to in the app's
    /// own Connected apps, at that service's card.
    @Test func aServiceThatNeedsYouLeadsToItsCard() throws {
        let note = try Self.note(#"""
        {"app":"netflix","history":null,"href":"/settings/connected-apps?app=netflix","parts":[
          {"at":null,"kind":"strong","text":"Netflix signed you out"},
          {"at":null,"kind":"sep","text":" · "},
          {"at":null,"kind":"text","text":"reconnect"}],"tone":"need"}
        """#)

        #expect(note.tone == .need)
        #expect(note.text(in: .gmt) == "Netflix signed you out · reconnect")
        #expect(note.destination == .connectedApps(service: "netflix"))
    }

    /// No card named (or a server before the field): the section alone.
    @Test func aNoteWithoutACardOpensTheSectionAlone() throws {
        let note = try Self.note(#"""
        {"history":null,"href":"/settings/connected-apps","parts":[
          {"at":null,"kind":"strong","text":"3 to review"}],"tone":"calm"}
        """#)
        #expect(note.destination == .connectedApps(service: nil))
        // A service this build doesn't know still has a card to open
        let later = try Self.note(#"""
        {"app":"peacock","history":null,"href":"/settings/connected-apps?app=peacock","parts":[
          {"at":null,"kind":"text","text":"x"}],"tone":"need"}
        """#)
        #expect(later.destination == .connectedApps(service: "peacock"))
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
