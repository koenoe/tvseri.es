import Core
import Foundation
import Testing

/// Continue watching's words that depend on now: the server's answer
/// (`contract/app/home-me`) carries each last watch and the sync note's
/// parts, and the app words their day on its own clock
/// (`contract/rules/relative-date`).
struct ContinueWatchingWordsTests {
    /// The answers' own now: Nov 11, 2026, noon UTC
    private static let now = Date(timeIntervalSince1970: 1_794_398_400)

    private func synced() throws -> HomeMe {
        try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member-synced.json"))
    }

    // MARK: - The pill and the row's line

    @Test func thePillAndTheRowSayWhatTheWebsCardAndRowSay() throws {
        let items = try #require(try synced().continueWatching?.items)
        let now = Self.now

        // synced from BBC iPlayer last night: the service and the night
        #expect(items[0].lastWatchedLine(now: now) == "S01E01 · BBC iPlayer, last night")
        // synced from Netflix three days ago: the row names the weekday
        #expect(items[1].recentSyncLine(now: now) == "Netflix, Sun")
        // marked here: the pill says when, the row nothing
        #expect(items[2].lastWatchedLine(now: now) == "Last watched S01E01 yesterday")
        #expect(items[2].recentSyncLine(now: now) == nil)
    }

    /// Home kept overnight (offline) says the day it is then
    @Test func anAnswerKeptOvernightSaysTheRightDay() throws {
        let home = try synced()
        let items = try #require(home.continueWatching?.items)
        let tomorrow = Self.now.addingTimeInterval(86_400)

        #expect(items[0].lastWatchedLine(now: tomorrow) == "S01E01 · BBC iPlayer, Tue")
        #expect(items[2].lastWatchedLine(now: tomorrow) == "Last watched S01E01 Tue")
        #expect(items[0].recentSyncLine(now: tomorrow) == "BBC iPlayer, Tue")
        #expect(home.syncNote?.text(in: .gmt, now: tomorrow) == "Yesterday · 1 episode from BBC iPlayer")
    }

    // MARK: - The sync note

    @Test func lastNightsEpisodesFromOneServiceLeadToItsHistory() throws {
        let note = try #require(try synced().syncNote)

        #expect(note.tone == .calm)
        #expect(note.text(in: .gmt, now: Self.now) == "Last night · 1 episode from BBC iPlayer")
        #expect(note.parts.map(\.kind) == [.night, .sep, .strong, .text])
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
        #expect(note.text(in: .gmt, now: Self.now) == "Synced 05:12 · nothing new")
        #expect(note.text(in: TimeZone(identifier: "Europe/Amsterdam")!, now: Self.now) == "Synced 06:12 · nothing new")
        #expect(note.destination == .history(from: nil))
    }

    @Test func aServiceThatNeedsYouOpensItsCardInTheApp() throws {
        let home = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member-service-needs-you.json"))
        let note = try #require(home.syncNote)

        #expect(note.tone == .need)
        #expect(note.text(in: .gmt, now: Self.now) == "Netflix signed you out · reconnect")
        #expect(note.destination == .connectedApp(service: "netflix"))
    }

    @Test func aPartOfANewKindIsLeftOut() throws {
        let future = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app-future/home-me/new-fields.json"))
        let note = try #require(future.syncNote)

        #expect(note.text(in: .gmt, now: Self.now) == "Last night · 1 episode from BBC iPlayer")
    }

    private static func note(_ json: String) throws -> HomeMe.SyncNote {
        try JSONDecoder().decode(HomeMe.SyncNote.self, from: Data(json.utf8))
    }
}
