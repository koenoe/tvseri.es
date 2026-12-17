import Core
import Foundation
import Testing

/// The welcome's connect step as the contract holds it
struct WelcomeHistoryTests {
    private static let decoder = JSONDecoder()

    @Test func everyAnswerDecodes() throws {
        let files = try Contract.files("app", "welcome-history")
        #expect(files.map(\.lastPathComponent) == ["brought-in.json", "just-linked.json", "nothing-linked.json", "plex-unread.json"])
        for file in files {
            #expect(throws: Never.self, "\(file.lastPathComponent)") {
                try Self.decoder.decode(WelcomeHistory.self, from: Data(contentsOf: file))
            }
        }
    }

    /// A link still to sync opens; the cards past `shown` fold behind the
    /// server's words; no order line in the welcome
    @Test func aJustLinkedServiceOpensAndTheRestFold() throws {
        let history = try Self.decoder.decode(WelcomeHistory.self, from: Contract.data("app/welcome-history/just-linked.json"))
        #expect(history.opens == "netflix")
        #expect(history.shown == 3)
        #expect(history.cards.count > history.shown)
        #expect(history.expand?.more == "More services · \(history.cards.count - history.shown)")
        #expect(history.groups.streaming.hint == nil)
        #expect(!history.done)
    }

    @Test func plexUnreadLeavesItsCardOut() throws {
        let history = try Self.decoder.decode(WelcomeHistory.self, from: Contract.data("app/welcome-history/plex-unread.json"))
        #expect(history.plex == nil)
    }
}
