@testable import Core
import Foundation
import Testing

/// The welcome's connect step as the contract holds it
struct WelcomeHistoryTests {
    private static let decoder = JSONDecoder()

    /// A link still to sync is the wallet's front; the cards past `shown`
    /// fold behind the server's words; no order line in the welcome
    @Test func aJustLinkedServiceIsInFrontAndTheRestFold() throws {
        let history = try Self.decoder.decode(WelcomeHistory.self, from: Contract.data("app/welcome-history/just-linked.json"))
        #expect(history.wallet == ConnectedApps.Wallet(order: ["netflix"]))
        #expect(history.shown == 3)
        #expect(history.cards.count > history.shown)
        #expect(history.expand?.more == "More services · \(history.cards.count - history.shown)")
    }

    @Test func plexUnreadLeavesItsCardOut() throws {
        let history = try Self.decoder.decode(WelcomeHistory.self, from: Contract.data("app/welcome-history/plex-unread.json"))
        #expect(history.plex == nil)
    }
}
