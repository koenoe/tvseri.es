@testable import Core
import Foundation
import Synchronization
import Testing

/// The Library's failure, empty and edge states the web handles (STATE-GAPS
/// 10 Dec, Library and profile rows): a member's data never outlives their
/// session, a member who is gone is gone, a pick that fails says so, and
/// paging reads on from what is shown.
@MainActor
struct ProfileStateGapsTests {
    // MARK: - Row 1: nothing of a member outlives their session

    @Test func theOwnersLibrarySessionIsTheSignedInMembersAndOnlyTheirs() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let first = model.ownerProfile
        #expect(first.username == "alex")

        await model.refresh()
        // The same member: the same session, with what it loaded.
        #expect(model.ownerProfile === first)
    }

    @Test func signingOutDropsTheOwnersLibraryAtOnce() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let overview = try Contract.data("app/profile-overview/owner.json")
        await h.server.answerAPI { _ in (200, [:], overview) }
        await model.ownerProfile.loadOverview(model: model)
        #expect(model.ownerProfile.overview != nil)

        await model.signOut()

        #expect(model.ownerProfile.isUnnamed)
        #expect(model.ownerProfile.overview == nil)
        #expect(model.ownerProfile.library == nil)
    }

    /// Another member signs in without a relaunch: until their `/me` lands
    /// the Library is unnamed (its placeholders), never the last member's.
    @Test func anotherMemberSigningInNeverSeesTheLastMembersLibrary() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let overview = try Contract.data("app/profile-overview/owner.json")
        await h.server.answerAPI { _ in (200, [:], overview) }
        await model.ownerProfile.loadOverview(model: model)
        await model.signOut()

        var mara = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/me/member.json")) as? [String: Any])
        mara["username"] = "mara"
        mara["id"] = "01STUBMARA0000000000000000"
        let maraMe = try JSONSerialization.data(withJSONObject: mara)
        let seenDuringSignIn = Mutex<[String]>([])
        await h.server.answerAPI { _ in (200, [:], maraMe) }
        await model.signIn { url in
            let callback = try await h.server.authorize(url)
            await MainActor.run {
                seenDuringSignIn.withLock { $0.append(model.ownerProfile.username) }
            }
            return callback
        }

        #expect(seenDuringSignIn.withLock { $0 } == [""])
        #expect(model.phase == .signedIn)
        #expect(model.ownerProfile.username == "mara")
        #expect(model.ownerProfile.overview == nil)
    }

    /// A member's profile as one viewer saw it (their match, whether they
    /// follow) is never what the next viewer's session starts from.
    @Test func aMembersProfileAsYouSawItLeavesWithYourSession() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let visitor = try Contract.data("app/profile-overview/visitor.json")
        await h.server.answerAPI { _ in (200, [:], visitor) }
        let seen = ProfileSession(username: "mara")
        await seen.loadOverview(model: model)
        #expect(seen.overview?.visitor != nil)
        #expect(model.stored(.profileOverview(username: "mara")) != nil)

        await model.signOut()

        #expect(model.stored(.profileOverview(username: "mara")) == nil)
        #expect(model.cached(.profileOverview(username: "mara")) == nil)
    }

    /// A shelf's answer knows the counts but not the member's followers,
    /// Member since or services: until the profile answers there is no
    /// identity, so nothing draws "0 followers" or a Follow it can't tell
    /// (the owner's Duo, 11 Dec: the Circle's @beth showed zeros).
    @Test func aShelfAnsweredBeforeTheProfileMakesNoIdentity() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let library = try Contract.data("app/profile-library/visitor.json")
        await h.server.answerAPI { _ in (200, [:], library) }
        let session = ProfileSession(username: "mara", region: "GB")
        await session.loadLibrary(model: model, shelf: .watching)

        #expect(session.library != nil && session.overview == nil)
        #expect(session.identity == nil)
    }

    // MARK: - Rows 2 and 3: a member who is gone

    @Test func a404MarksTheMemberGoneAndDropsEverythingKept() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let overview = try Contract.data("app/profile-overview/visitor.json")
        let library = try Contract.data("app/profile-library/visitor.json")
        await h.server.answerAPI { request in
            request.url?.path().hasSuffix("/library") == true ? (200, [:], library) : (200, [:], overview)
        }
        let session = ProfileSession(username: "mara", region: "GB")
        await session.loadOverview(model: model)
        await session.loadLibrary(model: model, shelf: .watching)
        #expect(session.overview != nil && session.library != nil)

        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }
        await session.loadOverview(model: model, force: true)

        #expect(session.memberGone)
        #expect(session.overview == nil)
        #expect(session.library == nil)
        #expect(session.identity == nil)
        #expect(session.overviewError == nil)
    }

    @Test(arguments: [ProfileSection.overview, .library, .calendar, .history, .circle])
    func everyPagesFirst404MeansTheMemberIsGone(_ section: ProfileSection) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }
        let session = ProfileSession(username: "ghost", region: "GB")

        await session.load(section, model: model, force: false)

        #expect(session.memberGone)
    }

    /// The stats route 404s for a year still to come as well: that year's
    /// own failure, never the member gone.
    /// Your own handle answering 404 (renamed on the web a moment ago) is
    /// each part's failure, not the 404 page over your Library.
    @Test func yourOwnHandlesFirst404IsAFailureNotAMemberGone() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let username = try #require(model.me?.username)
        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }

        await model.ownerProfile.loadOverview(model: model)

        #expect(model.ownerProfile.username == username.lowercased())
        #expect(!model.ownerProfile.memberGone)
        #expect(model.ownerProfile.overviewError == .api(.notFound))
    }

    @Test func aFutureYearsStats404IsThatYearsOwnFailure() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }
        let session = ProfileSession(username: "mara", region: "GB", currentYear: 2026)

        await session.loadStats(year: 2027, model: model)

        #expect(!session.memberGone)
        #expect(session.statsError == .api(.notFound))
    }

    @Test func aCurrentYearsStats404MeansTheMemberIsGone() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }
        let session = ProfileSession(username: "ghost", region: "GB", currentYear: 2026)

        await session.loadStats(model: model)

        #expect(session.memberGone)
    }

    // MARK: - Row 12: the year is the UTC year, as the web's

    @Test func theCurrentYearIsUTCsWhateverThePhonesZone() throws {
        // 1 Jan 2027 05:00 in Kiribati (UTC+14) is still 31 Dec 2026 in UTC.
        let kiritimati = try #require(TimeZone(identifier: "Pacific/Kiritimati"))
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = kiritimati
        let date = try #require(calendar.date(from: DateComponents(year: 2027, month: 1, day: 1, hour: 5)))
        #expect(calendar.component(.year, from: date) == 2027)

        #expect(ProfileSession.utcYear(at: date) == 2026)
    }

    // MARK: - Row 8: a Came from or Jump pick that fails

    private func history(nextCursor: String? = "100") throws -> Data {
        var json = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-history/owner.json")) as? [String: Any])
        json["nextCursor"] = nextCursor ?? NSNull()
        return try JSONSerialization.data(withJSONObject: json)
    }

    @Test func aPickThatFailsShowsTheFailureNotTheLastDiary() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try history()
        await h.server.answerAPI { request in
            request.url?.query()?.contains("month=") == true ? (503, [:], Data()) : (200, [:], answer)
        }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)
        #expect(session.historyError == nil)

        await session.jumpHistory(to: "2026-05", model: model)

        // The URL's state: the month asked for, its read failed; the last
        // diary stays for the panel, the page says it didn't load.
        #expect(session.historyMonth == "2026-05")
        #expect(session.historyError != nil)
        #expect(session.history != nil)
        #expect(!session.historyPickPending)

        await h.server.answerAPI { _ in (200, [:], answer) }
        await session.loadHistory(model: model)
        #expect(session.historyError == nil)
    }

    @Test func aRefreshThatFailsKeepsTheDiaryItShows() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try history()
        await h.server.answerAPI { _ in (200, [:], answer) }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)

        await h.server.answerAPI { _ in (503, [:], Data()) }
        await session.loadHistory(model: model, joining: false)

        #expect(session.historyError == nil)
        #expect(session.history != nil)
    }

    /// Load older pages on from the diary shown, never with a filter whose
    /// read failed.
    @Test func loadOlderReadsOnFromTheDiaryShown() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try history()
        let queries = Mutex([String]())
        await h.server.answerAPI { request in
            let query = request.url?.query() ?? ""
            queries.withLock { $0.append(query) }
            return query.contains("from=") ? (503, [:], Data()) : (200, [:], answer)
        }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)
        await session.showHistory(from: .netflixSync, model: model)

        await session.loadMoreHistory(model: model)

        let older = try #require(queries.withLock { $0.last })
        #expect(older.contains("cursor=100"))
        #expect(!older.contains("from="))
    }

    // MARK: - Row 24: the next page fails

    @Test func aFailedOlderPageSaysSoUntilATryAgainLands() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try history()
        let last = try history(nextCursor: nil)
        await h.server.answerAPI { request in
            request.url?.query()?.contains("cursor=") == true ? (503, [:], Data()) : (200, [:], answer)
        }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)

        await session.loadMoreHistory(model: model)
        #expect(session.historyMoreFailed)

        await h.server.answerAPI { _ in (200, [:], last) }
        await session.loadMoreHistory(model: model)
        #expect(!session.historyMoreFailed)
        #expect(session.history?.nextCursor == nil)
    }

    @Test func aFailedCirclePageSaysSoUntilATryAgainLands() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        var circle = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-circle/visitor.json")) as? [String: Any])
        var following = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-social/following.json")) as? [String: Any])
        following["nextCursor"] = "c2"
        circle["visitorFollowing"] = following
        let circleData = try JSONSerialization.data(withJSONObject: circle)
        await h.server.answerAPI { request in
            request.url?.path().contains("/social/") == true ? (503, [:], Data()) : (200, [:], circleData)
        }
        let session = ProfileSession(username: "mara", region: "GB")
        await session.loadCircle(model: model)
        #expect(session.socialPages[.following]?.nextCursor == "c2")

        await session.loadMoreSocial(kind: .following, model: model)
        #expect(session.socialMoreFailed == .following)

        following["nextCursor"] = NSNull()
        let lastPage = try JSONSerialization.data(withJSONObject: following)
        await h.server.answerAPI { _ in (200, [:], lastPage) }
        await session.loadMoreSocial(kind: .following, model: model)
        #expect(session.socialMoreFailed == nil)
    }

    // MARK: - Row 9: a shelf that fails while another is shown

    private func shelf(_ shelf: String, nextCursor: String? = nil) throws -> Data {
        var json = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-library/owner.json")) as? [String: Any])
        json["shelf"] = shelf
        json["nextCursor"] = nextCursor ?? NSNull()
        return try JSONSerialization.data(withJSONObject: json)
    }

    @Test func aShelfThatFailsSaysSoWhileAnotherIsLoaded() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let watching = try shelf("watching")
        await h.server.answerAPI { request in
            request.url?.query()?.contains("shelf=stopped") == true ? (503, [:], Data()) : (200, [:], watching)
        }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.selectShelf(.watching, model: model)
        #expect(session.libraryError == nil)

        await session.selectShelf(.stopped, model: model)

        #expect(session.libraryShelf == .stopped)
        #expect(session.libraryError != nil)
        #expect(session.library?.shelf == .watching)
    }

    @Test func showMoreReadsOnFromTheShelfShown() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let watching = try shelf("watching", nextCursor: "w2")
        let queries = Mutex([String]())
        await h.server.answerAPI { request in
            let query = request.url?.query() ?? ""
            queries.withLock { $0.append(query) }
            return query.contains("shelf=stopped") ? (503, [:], Data()) : (200, [:], watching)
        }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.selectShelf(.watching, model: model)
        await session.selectShelf(.stopped, model: model)

        await session.loadMoreLibrary(model: model)

        let more = try #require(queries.withLock { $0.last })
        #expect(more.contains("cursor=w2"))
        #expect(more.contains("shelf=watching"))
    }

    // MARK: - Row 38: the calendar is read for where the viewer is

    @Test func theCalendarIsReadForTheViewersRegion() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let calendar = try Contract.data("app/profile-calendar/owner.json")
        let queries = Mutex([String]())
        await h.server.answerAPI { request in
            queries.withLock { $0.append(request.url?.query() ?? "") }
            return (200, [:], calendar)
        }
        let session = ProfileSession(username: "alex", region: "nl")

        await session.loadCalendar(model: model)

        #expect(queries.withLock { $0 } == ["region=NL"])
        #expect(Screen<ProfileCalendar>.profileCalendar(username: "alex", region: "NL").key
            != Screen<ProfileCalendar>.profileCalendar(username: "alex", region: "GB").key)
    }

    // MARK: - Rows 4, 5 and 6: the App API's null parts

    /// Row 4: a follow state the API couldn't read is unknown, not "not following".
    @Test func aFollowStateThatFailedIsUnknown() throws {
        let overview = try JSONDecoder().decode(
            ProfileOverview.self,
            from: Contract.data("app/profile-overview/visitor-follow-failed.json")
        )
        #expect(overview.identity.following == nil)
        #expect(!overview.identity.countsFailed)
    }

    /// Row 5: each owner lane that failed is nil on its own; the rest of the
    /// Overview still reads.
    @Test func everyOwnerLaneThatFailedIsItsOwnFailure() throws {
        let overview = try JSONDecoder().decode(
            ProfileOverview.self,
            from: Contract.data("app/profile-overview/owner-outage.json")
        )
        let owner = try #require(overview.owner)
        #expect(owner.upNext == nil)
        #expect(owner.almostDone == nil)
        #expect(owner.outNow == nil)
        #expect(owner.catchingUp == nil)
        #expect(owner.comingUp == nil)
        #expect(owner.paused == nil)
        #expect(owner.seasonLedger == nil)
        #expect(owner.circle == nil)
        #expect(owner.pickOne != nil)
        #expect(overview.favourites == nil)
        #expect(overview.recentlyWatched == nil)
        #expect(overview.identity.username == "alex")
    }

    /// Row 6: counts the API couldn't read are flagged; an answer without
    /// the flag (an older API) reads as counted.
    @Test func countsThatFailedAreFlaggedNotZero() throws {
        let failed = try JSONDecoder().decode(
            ProfileOverview.self,
            from: Contract.data("app/profile-overview/visitor-counts-failed.json")
        )
        #expect(failed.identity.countsFailed)
        #expect(failed.identity.episodesCount == 0)

        var json = try #require(
            JSONSerialization.jsonObject(with: Contract.data("app/profile-overview/owner.json")) as? [String: Any]
        )
        var identity = try #require(json["identity"] as? [String: Any])
        identity.removeValue(forKey: "countsFailed")
        json["identity"] = identity
        let older = try JSONDecoder().decode(ProfileOverview.self, from: JSONSerialization.data(withJSONObject: json))
        #expect(!older.identity.countsFailed)
    }
}
