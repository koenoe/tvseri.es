import Core
import Foundation
import Testing

/// Which parts of an answer may fail on their own and which fail the answer:
/// Home's optional rows hide themselves; a profile page's own list never
/// turns into an empty state it doesn't have.
struct LenientDecodingTests {
    private func fixture(_ path: String) throws -> [String: Any] {
        try #require(JSONSerialization.jsonObject(with: Contract.data(path)) as? [String: Any])
    }

    private func decode<T: Decodable>(_ type: T.Type, _ object: [String: Any]) throws -> T {
        try JSONDecoder().decode(type, from: JSONSerialization.data(withJSONObject: object))
    }

    // MARK: Home (F12)

    @Test func homeMeKeepsTheAnswerWhenAnOptionalRowIsUnreadable() throws {
        var me = try fixture("app/home-me/member.json")
        me["getStarted"] = "a shape a later server sent"
        me["becauseYouWatched"] = ["items": 3]
        me["thisWeek"] = 42
        me["spotlightLines"] = [1, 2]
        me["versusLine"] = ["not": "a string"]
        me["inProgressIds"] = "x"

        let decoded = try decode(HomeMe.self, me)

        #expect(decoded.getStarted == nil)
        #expect(decoded.becauseYouWatched == nil)
        #expect(decoded.thisWeek.isEmpty)
        #expect(decoded.spotlightLines.isEmpty)
        #expect(decoded.versusLine == nil)
        #expect(decoded.inProgressIds.isEmpty)
        #expect(!decoded.watchlistIds.isEmpty)
    }

    @Test func homeMeSkipsOnlyTheContinueCardItCantRead() throws {
        var me = try fixture("app/home-me/member.json")
        var continueWatching = try #require(me["continueWatching"] as? [String: Any])
        var items = try #require(continueWatching["items"] as? [[String: Any]])
        let total = items.count
        items[0]["title"] = nil
        // A runtime the server averaged: minutes with a fraction.
        items[1]["runtime"] = 42.5
        continueWatching["items"] = items
        me["continueWatching"] = continueWatching

        let decoded = try decode(HomeMe.self, me)

        let cards = try #require(decoded.continueWatching?.items)
        #expect(cards.count == total - 1)
        #expect(cards.first?.runtime == 42.5)
    }

    @Test func homeMeFailsWithoutItsIdLists() throws {
        var me = try fixture("app/home-me/member.json")
        me["watchlistIds"] = "x"
        #expect(throws: DecodingError.self) {
            _ = try decode(HomeMe.self, me)
        }
    }

    // MARK: Profile lists (F11)

    /// A list a later server reshaped: not a list at all, or items none of which decode.
    private static func broken(_ kind: String) -> Any {
        kind == "not a list" ? "not a list" : [["nothing": "it knows"], ["nothing": "else"]]
    }

    @Test(arguments: ["not a list", "every item unreadable"])
    func aLibraryWhoseListFailedIsAFailedRead(kind: String) throws {
        var library = try fixture("app/profile-library/owner.json")
        library["items"] = Self.broken(kind)
        #expect(throws: DecodingError.self) {
            _ = try decode(ProfileLibrary.self, library)
        }
    }

    @Test func aLibrarySkipsOnlyTheTileItCantRead() throws {
        var library = try fixture("app/profile-library/owner.json")
        var items = try #require(library["items"] as? [[String: Any]])
        let total = items.count
        items[0]["title"] = nil
        library["items"] = items

        #expect(try decode(ProfileLibrary.self, library).items.count == total - 1)
    }

    @Test func anEmptyShelfIsStillEmpty() throws {
        var library = try fixture("app/profile-library/owner.json")
        library["items"] = [Any]()
        #expect(try decode(ProfileLibrary.self, library).items.isEmpty)
    }

    @Test(arguments: ["not a list", "every item unreadable"])
    func aHistoryWhoseMonthsFailedIsAFailedRead(kind: String) throws {
        var history = try fixture("app/profile-history/owner.json")
        history["months"] = Self.broken(kind)
        #expect(throws: DecodingError.self) {
            _ = try decode(ProfileHistory.self, history)
        }
    }

    @Test func aHistorySkipsOnlyTheMonthItCantRead() throws {
        var history = try fixture("app/profile-history/owner.json")
        var months = try #require(history["months"] as? [[String: Any]])
        let total = months.count
        months[0]["title"] = nil
        history["months"] = months

        #expect(try decode(ProfileHistory.self, history).months.count == total - 1)
    }
}
