import Core
import Foundation
import Testing

/// How far back on the phone's calendar: the web's own cases
/// (`syncScope.test.ts`), so the two apps offer the same days and words.
@MainActor
struct SyncScopeTests {
    private static let decoder = JSONDecoder()

    private static var london: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/London")!
        return calendar
    }

    /// Thu 19 Nov 2026, 15:00 local
    private static let now = day(2026, 11, 19, hour: 15)

    private static func day(_ year: Int, _ month: Int, _ day: Int, hour: Int = 0, minute: Int = 0) -> Date {
        london.date(from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute))!
    }

    private static func scope(_ file: String = "first-sync") throws -> SinceScope {
        let page = try decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/\(file).json"))
        return try #require(page.cards.first?.scope)
    }

    /// The contract's scope with an earlier link's last sync
    private static func relinked(_ reached: Date) throws -> SinceScope {
        var json = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/connections/first-sync.json")) as? [String: Any])
        var cards = try #require(json["cards"] as? [[String: Any]])
        var scope = try #require(cards[0]["scope"] as? [String: Any])
        scope["resumeFrom"] = reached.timeIntervalSince1970 * 1000
        scope["first"] = ["kind": "last-sync"]
        scope["choices"] = [["back": ["kind": "last-sync"], "id": "last", "label": "Last sync"]] + ((scope["choices"] as? [[String: Any]]) ?? []).dropFirst()
        cards[0]["scope"] = scope
        json["cards"] = cards
        return try #require(try decoder.decode(ConnectedApps.self, from: JSONSerialization.data(withJSONObject: json)).cards.first?.scope)
    }

    @Test func theDayFirstShownIsThreeMonthsBackAtItsStart() throws {
        #expect(SyncScope.defaultSince(try Self.scope(), now: Self.now, calendar: Self.london) == Self.day(2026, 8, 19))
    }

    /// Nothing picked, Sync now still sends the day on the pass: without one
    /// the server reads the whole history
    @Test func theDayShownIsTheDaySent() throws {
        let scope = try Self.scope()
        #expect(SyncScope.shown(nil, scope: scope, now: Self.now, calendar: Self.london) == .since(Self.day(2026, 8, 19)))
        #expect(SyncScope.shown(.everything, scope: scope, now: Self.now, calendar: Self.london) == .everything)
        #expect(SyncScope.shown(.since(Self.day(2026, 2, 1)), scope: scope, now: Self.now, calendar: Self.london) == .since(Self.day(2026, 2, 1)))
    }

    @Test func theQuickDaysAreAWeekAMonthThreeMonthsAndTheYearsStart() throws {
        let choices = SyncScope.choices(try Self.scope(), now: Self.now, calendar: Self.london)

        #expect(choices.map(\.choice.id) == ["1w", "1m", "3m", "year"])
        #expect(choices.map(\.choice.label) == ["1 week ago", "1 month ago", "3 months ago", "Start of the year"])
        #expect(choices.map(\.day) == [Self.day(2026, 11, 12), Self.day(2026, 10, 19), Self.day(2026, 8, 19), Self.day(2026, 1, 1)])
    }

    @Test func afterLinkingAgainTheLastSyncsDayLeadsAndIsShownFirst() throws {
        let scope = try Self.relinked(Self.day(2026, 11, 2, hour: 21, minute: 30))

        #expect(SyncScope.defaultSince(scope, now: Self.now, calendar: Self.london) == Self.day(2026, 11, 2))
        #expect(SyncScope.choices(scope, now: Self.now, calendar: Self.london).first?.day == Self.day(2026, 11, 2))
        #expect(SyncScope.line(.since(Self.day(2026, 11, 2)), scope: scope, calendar: Self.london)
            == "Carries on from your last sync. Pick an earlier day to read further back.")
    }

    @Test func theLineSaysWhatEachChoiceReads() throws {
        let scope = try Self.scope()

        #expect(SyncScope.line(.since(Self.day(2026, 8, 19)), scope: scope, calendar: Self.london) == "From August 19, 2026 to today.")
        #expect(SyncScope.line(.everything, scope: scope, calendar: Self.london) == "Your whole history, in one go.")
    }

    @Test func theDayButtonIsShortWithTheYearOnlyWhenItIsntThisOne() {
        #expect(SyncScope.buttonWords(Self.day(2026, 8, 19), now: Self.now, calendar: Self.london) == "Aug 19")
        #expect(SyncScope.buttonWords(Self.day(2025, 11, 19), now: Self.now, calendar: Self.london) == "Nov 19, 2025")
    }

    @Test func aDayGoesAsItsStartInEpochMillisecondsAndEverythingAsNull() {
        #expect(SyncScopeChoice.since(Self.day(2026, 8, 19)).since == Self.day(2026, 8, 19).timeIntervalSince1970 * 1000)
        #expect(SyncScopeChoice.everything.since == nil)
    }

    @Test func aRunUnderWayCarriesWhenItWasAskedForAndItsCounts() throws {
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/syncing.json"))
        let card = try #require(page.cards.first)

        #expect(card.scope == nil)
        #expect(card.sync?.running != nil)
        let written = try #require(card.sync?.counts.first)
        #expect(written.count == 12)
        #expect(written.key == "written")
        #expect(written.words == "new episodes")
        #expect(card.sync?.spoken.contains("12 new episodes") == true)
    }

    // MARK: Sync now

    private func signedIn() async throws -> (Harness, AppModel) {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"state":"queued"}"#.utf8)) }
        return (h, model)
    }

    private func sent(_ h: Harness) async throws -> [[String: Any]] {
        try await h.server.requests
            .filter { $0.url?.path() == "/api/app/me/connections/netflix/sync" }
            .map { try #require(try JSONSerialization.jsonObject(with: $0.httpBody ?? Data()) as? [String: Any]) }
    }

    @Test func syncNowSendsTheChosenDayEverythingAsNullAndALaterOneNoScope() async throws {
        let (h, model) = try await signedIn()

        try await model.syncConnection("netflix", scope: .since(Self.day(2026, 8, 19)))
        try await model.syncConnection("netflix", scope: .everything)
        try await model.syncConnection("netflix", scope: nil)

        let bodies = try await sent(h)
        #expect(bodies[0]["since"] as? Double == Self.day(2026, 8, 19).timeIntervalSince1970 * 1000)
        #expect(bodies[1].keys.sorted() == ["since"])
        #expect(bodies[1]["since"] is NSNull)
        #expect(bodies[2].isEmpty)
    }
}
