import Core
import Foundation
import Testing

/// The messages the server sends (`contract/push`) as iOS hands them over.
struct PushMessageTests {
    private func message(_ name: String) throws -> PushMessage {
        let object = try JSONSerialization.jsonObject(with: Contract.data("push/\(name).json"))
        let userInfo = try #require(object as? [String: Any])
        return try #require(PushMessage(userInfo: userInfo))
    }

    @Test(arguments: [
        ("episode", PushMessage.Place.calendar(day: "2026-12-25"), NotificationKind.episodes),
        ("finished", .series(136_315), .finished),
        ("first-sync", .connection("netflix"), nil),
        ("follower", .member("mara"), .followers),
        ("followers", .circle, .followers),
        ("stopped", .connection("netflix"), .syncs),
    ] as [(String, PushMessage.Place, NotificationKind?)])
    func aTapGoesWhereTheMessageIsAbout(_ name: String, _ open: PushMessage.Place, _ kind: NotificationKind?) throws {
        let message = try message(name)

        #expect(message.open == open)
        #expect(message.kind == kind)
    }

    @Test func onlyAFinishedSeriesHasAHeart() throws {
        #expect(try message("finished").favourite == 136_315)
        #expect(try message("episode").favourite == nil)
    }

    @Test func aPlaceOrKindOfALaterServerOnlyOpensTheApp() throws {
        let message = try #require(PushMessage(userInfo: ["message": ["kind": "birthdays", "open": ["screen": "birthday", "seriesId": 1]]]))

        #expect(message.open == nil)
        #expect(message.kind == nil)
    }

    @Test func whatIsntOursIsNoMessage() {
        #expect(PushMessage(userInfo: ["aps": ["alert": "hello"]]) == nil)
        #expect(PushMessage(userInfo: ["message": "hello"]) == nil)
    }
}
