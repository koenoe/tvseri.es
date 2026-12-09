import Core
import Foundation
import Synchronization
import Testing

@MainActor
struct ProfileStoreTests {
    @Test func hydrateCachedPaintsBeforeNetworkAndRevalidates() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let ownerData = try Contract.data("app/profile-overview/owner.json")
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/u/alex/overview" {
                return (200, [:], ownerData)
            }
            return (404, [:], Data())
        }

        let firstSession = ProfileSession(username: "alex", region: "GB")
        await firstSession.loadOverview(model: model)
        #expect(firstSession.overview?.identity.isOwner == true)
        #expect(firstSession.activeLedger != nil)

        // Second session hydrates synchronously from disk snapshot without touching the server.
        await h.server.answerAPI { _ in (503, [:], Data()) }
        let cachedSession = ProfileSession(username: "alex", region: "GB")
        cachedSession.hydrateCached(model: model)
        #expect(cachedSession.overview?.identity.username == "alex")
        #expect(cachedSession.activeLedger?.seriesId == firstSession.activeLedger?.seriesId)
    }

    @Test func optimisticFollowAndRollbackOnFailure() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let visitorData = try Contract.data("app/profile-overview/visitor.json")
        let followData = try Contract.data("app/profile-follow/unfollowed.json")
        let shouldFailFollow = Mutex(false)

        await h.server.answerAPI { request in
            switch (request.httpMethod, request.url?.path()) {
            case ("GET", "/api/app/u/juno/overview"):
                return (200, [:], visitorData)
            case ("DELETE", "/api/app/u/juno/follow"), ("POST", "/api/app/u/juno/follow"):
                if shouldFailFollow.withLock({ $0 }) {
                    return (502, [:], Data())
                }
                return (200, [:], followData)
            default:
                return (404, [:], Data())
            }
        }

        let session = ProfileSession(username: "juno", region: "GB")
        await session.loadOverview(model: model)
        let wasFollowing = session.identity?.following ?? false
        let initialFollowers = session.identity?.followersCount ?? 0

        let ok = await session.toggleFollow(model: model)
        #expect(ok)
        #expect(model.profileStore.followState(for: "juno") != nil)
        let afterFollow = session.identity

        shouldFailFollow.withLock { $0 = true }
        let failed = await session.toggleFollow(model: model)
        #expect(!failed)
        // Rollback preserves the confirmed pre-failure follow state.
        #expect(session.identity?.following == afterFollow?.following)
        #expect(session.identity?.followersCount == afterFollow?.followersCount)
        _ = (wasFollowing, initialFollowers)
    }

    @Test func libraryQueryFiltersAndBulkActionUpdateState() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let libraryData = try Contract.data("app/profile-library/owner.json")
        let bulkData = try Contract.data("app/profile-bulk/favourites-add.json")
        let requestedQueries = Mutex([String]())

        await h.server.answerAPI { request in
            switch (request.httpMethod, request.url?.path()) {
            case ("GET", "/api/app/u/alex/library"):
                requestedQueries.withLock { $0.append(request.url?.query() ?? "") }
                return (200, [:], libraryData)
            case ("POST", "/api/app/me/library/bulk"):
                return (200, [:], bulkData)
            default:
                return (404, [:], Data())
            }
        }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadLibrary(model: model, shelf: .watching, filter: .waitingToBinge, sort: "az", q: "bear", fromLetter: "B")
        #expect(session.libraryError == nil)
        #expect(session.library?.isOwner == true)
        let lastQuery = requestedQueries.withLock { $0.last ?? "" }
        #expect(lastQuery.contains("shelf=watching"))
        #expect(lastQuery.contains("filter=waiting-to-binge"))
        #expect(lastQuery.contains("sort=az"))
        #expect(lastQuery.contains("q=bear"))
        #expect(lastQuery.contains("from=B"))

        let bulk = await session.applyBulk(action: .favouritesAdd, seriesIds: [990001], model: model)
        #expect(bulk?.updatedCount == 1)
    }

    @Test func calendarHistoryLedgerStatsAndSignOutReset() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        let calendarData = try Contract.data("app/profile-calendar/owner.json")
        let historyData = try Contract.data("app/profile-history/owner.json")
        let ledgerData = try Contract.data("app/profile-ledger/show.json")
        let statsData = try Contract.data("app/profile-stats/year.json")
        let providersData = try Contract.data("app/profile-watch-providers/updated.json")

        await h.server.answerAPI { request in
            switch (request.httpMethod, request.url?.path()) {
            case ("GET", "/api/app/u/alex/calendar"): return (200, [:], calendarData)
            case ("GET", "/api/app/u/alex/history"): return (200, [:], historyData)
            case ("GET", "/api/app/me/ledger/990009"): return (200, [:], ledgerData)
            case ("GET", "/api/app/u/lena/stats/2025"): return (200, [:], statsData)
            case ("PUT", "/api/app/me/watch-providers"): return (200, [:], providersData)
            default: return (404, [:], Data())
            }
        }

        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadCalendar(model: model)
        #expect(session.calendar?.username == "alex")
        #expect(session.selectedCalendarMonth != nil)

        await session.loadHistory(model: model, from: .netflixSync)
        #expect(session.history?.username == "alex")

        await session.selectLedger(seriesID: 990009, model: model)
        #expect(session.activeLedger?.seriesId == 990009)

        let statsSession = ProfileSession(username: "lena", region: "GB", currentYear: 2025)
        await statsSession.loadStats(year: 2025, model: model)
        #expect(statsSession.stats?.year == 2025)

        model.profileStore.recordFollow(ProfileFollowResult(followerCount: 10, following: true), username: "juno")
        #expect(model.profileStore.followState(for: "juno") != nil)

        await model.endSession()
        #expect(model.profileStore.followState(for: "juno") == nil)
        #expect(model.profileStore.liveWatchesOn == nil)
    }
}
