import Foundation
import Observation

/// Profile sub-destinations used to lazily hydrate cached disk payloads.
public enum ProfileSection: String, Sendable {
    case overview
    case calendar
    case library
    case history
    case circle
    case stats
}

/// Per-profile window/route state across Overview, Calendar, Library, History,
/// Circle, and Stats. Hydrates synchronously from disk snapshots before the
/// first frame renders, and isolates query/filter state per window for Duo.
@MainActor
@Observable
public final class ProfileSession {
    public let username: String
    public let region: String

    // Loaded payloads
    public private(set) var overview: ProfileOverview?
    public private(set) var library: ProfileLibrary?
    public private(set) var calendar: ProfileCalendar?
    public private(set) var history: ProfileHistory?
    public private(set) var circle: ProfileCircle?
    public private(set) var stats: ProfileStats?

    // Inline season ledger & paginated social sheets
    public private(set) var activeLedger: ProfileLedger?
    public private(set) var loadingLedgerSeriesId: Int?
    public private(set) var socialPages: [ProfileSocialKind: ProfileSocialPage] = [:]
    public private(set) var loadingSocialKind: ProfileSocialKind?

    // Per-tab load status
    public private(set) var loadingOverview = false
    public private(set) var overviewError: LoadError?
    public private(set) var loadingLibrary = false
    public private(set) var loadingMoreLibrary = false
    public private(set) var libraryError: LoadError?
    public private(set) var loadingCalendar = false
    public private(set) var calendarError: LoadError?
    public private(set) var loadingHistory = false
    public private(set) var loadingMoreHistory = false
    public private(set) var historyError: LoadError?
    public private(set) var loadingCircle = false
    public private(set) var circleError: LoadError?
    public private(set) var loadingStats = false
    public private(set) var statsError: LoadError?

    // Library query state
    public var libraryShelf: ProfileLibrary.Shelf?
    public var libraryFilter: ProfileLibrary.WatchingFilter?
    public var librarySort: String?
    public var libraryQuery = ""
    public var libraryFromLetter: String?
    public var libraryWith: ProfileLibrary.WithFilter?
    public var libraryBeforeCount = 0

    // Calendar UI selection state
    public var selectedCalendarMonth: String?
    public var selectedCalendarDay: String?

    // History query state
    public var historyFrom: ProfileWatchSource?
    public var historyMonth: String?

    // Stats active year
    public private(set) var currentYear: Int
    public var selectedStatsYear: Int

    // Mutation busy flags
    public private(set) var isTogglingFollow = false
    public private(set) var isApplyingBulk = false
    public private(set) var isSavingProviders = false
    @ObservationIgnored private var seenMutationGeneration = 0
    @ObservationIgnored private var libraryRequestID = 0
    @ObservationIgnored private var statsRequestID = 0

    public init(
        username: String,
        region: String = Locale.current.region?.identifier ?? "GB",
        currentYear: Int = Calendar(identifier: .gregorian).component(.year, from: .now)
    ) {
        self.username = username.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
        self.region = region.uppercased()
        self.currentYear = currentYear
        self.selectedStatsYear = currentYear
    }

    // MARK: - Synchronous Frame-0 Hydration

    public func hydrateCached(model: AppModel) {
        for section in [ProfileSection.overview, .library, .calendar, .history, .circle, .stats] {
            hydrateSection(section, model: model)
        }
    }

    public func hydrateSection(_ section: ProfileSection, model: AppModel) {
        if overview == nil, let cached = model.stored(.profileOverview(username: username, region: region)) {
            overview = cached
            if activeLedger == nil {
                activeLedger = cached.owner?.seasonLedger.active
            }
        }
        switch section {
        case .overview:
            break
        case .library:
            if library == nil, let cached = model.stored(.profileLibrary(username: username)) {
                library = cached
                syncLibraryQuery(from: cached)
            }
        case .calendar:
            if calendar == nil, let cached = model.stored(.profileCalendar(username: username)) {
                applyCalendar(cached)
            }
        case .history:
            if history == nil, let cached = model.stored(.profileHistory(username: username)) {
                history = cached
            }
        case .circle:
            if circle == nil, let cached = model.stored(.profileCircle(username: username)) {
                circle = cached
            }
        case .stats:
            if stats == nil, let cached = model.stored(.profileStats(username: username, year: selectedStatsYear)) {
                stats = cached
                if cached.isCurrentYear {
                    currentYear = cached.year
                }
            }
        }
    }

    // MARK: - Resolved Identity Across Tabs

    public var identity: ProfileIdentity? {
        let base = overview?.identity
            ?? stats?.identity
            ?? synthesizedIdentity
        guard var base else { return nil }
        if let liveFollow = modelFollowOverride {
            base.following = liveFollow.following
            base.followersCount = liveFollow.followerCount
        }
        return base
    }

    @ObservationIgnored private weak var boundModel: AppModel?

    private var modelFollowOverride: ProfileFollowResult? {
        boundModel?.profileStore.followState(for: username)
    }

    public var watchesOn: [ProfileProviderIcon] {
        if overview?.identity.isOwner == true, let live = boundModel?.profileStore.liveWatchesOn {
            return live.watchesOn
        }
        return identity?.watchesOn ?? []
    }

    public var watchesOnExtra: Int {
        if overview?.identity.isOwner == true, let live = boundModel?.profileStore.liveWatchesOn {
            return live.watchesOnExtra
        }
        return identity?.watchesOnExtra ?? 0
    }

    // MARK: - Overview

    public func loadOverview(model: AppModel, force: Bool = false) async {
        boundModel = model
        if overview == nil, let cached = model.stored(.profileOverview(username: username, region: region)) {
            overview = cached
            activeLedger = activeLedger ?? cached.owner?.seasonLedger.active
        }
        if !force, overview != nil, seenMutationGeneration == model.profileStore.mutationGeneration {
            return
        }
        loadingOverview = true
        overviewError = nil
        defer { loadingOverview = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileOverview(username: username, region: region))
            overview = fresh
            if let ledger = fresh.owner?.seasonLedger.active {
                activeLedger = ledger
            } else if fresh.owner?.seasonLedger.shows.isEmpty == true {
                activeLedger = nil
            }
            seenMutationGeneration = model.profileStore.mutationGeneration
        } catch {
            if overview == nil {
                overviewError = error
            }
        }
    }

    public func selectLedger(seriesID: Int, model: AppModel) async {
        boundModel = model
        if activeLedger?.seriesId == seriesID { return }
        if overview?.owner?.seasonLedger.active?.seriesId == seriesID,
           let preset = overview?.owner?.seasonLedger.active {
            activeLedger = preset
            return
        }
        loadingLedgerSeriesId = seriesID
        defer { loadingLedgerSeriesId = nil }
        do {
            activeLedger = try await model.loadLedger(seriesID: seriesID)
        } catch {
            // Keep existing active ledger on transient error.
        }
    }

    // MARK: - Follow Toggle

    public func toggleFollow(model: AppModel) async -> Bool {
        boundModel = model
        guard !isTogglingFollow, let current = identity, !current.isOwner else { return false }
        let wasFollowing = current.following ?? false
        let optimistic = ProfileFollowResult(
            followerCount: max(0, current.followersCount + (wasFollowing ? -1 : 1)),
            following: !wasFollowing
        )
        let priorOverride = model.profileStore.followState(for: username)
        model.profileStore.recordFollow(optimistic, username: username)
        isTogglingFollow = true
        defer { isTogglingFollow = false }

        do {
            let confirmed = if wasFollowing {
                try await model.unfollow(username: username)
            } else {
                try await model.follow(username: username)
            }
            model.profileStore.recordFollow(confirmed, username: username)
            return true
        } catch {
            if let priorOverride {
                model.profileStore.recordFollow(priorOverride, username: username)
            } else {
                model.profileStore.recordFollow(
                    ProfileFollowResult(followerCount: current.followersCount, following: wasFollowing),
                    username: username
                )
            }
            return false
        }
    }

    // MARK: - Watch Providers (Owner Get Started)

    @discardableResult
    public func saveWatchProviders(_ providerIDs: [Int], model: AppModel) async -> Bool {
        boundModel = model
        guard !isSavingProviders else { return false }
        isSavingProviders = true
        defer { isSavingProviders = false }
        do {
            let updated = try await model.saveWatchProviders(providerIDs)
            model.profileStore.recordWatchesOn(updated)
            model.profileStore.notifyLibraryChanged()
            await loadOverview(model: model, force: true)
            return true
        } catch {
            return false
        }
    }

    // MARK: - Library

    public func loadLibrary(
        model: AppModel,
        shelf: ProfileLibrary.Shelf? = nil,
        filter: ProfileLibrary.WatchingFilter? = nil,
        sort: String? = nil,
        q: String? = nil,
        fromLetter: String? = nil,
        withFilter: ProfileLibrary.WithFilter? = nil,
        clearFilter: Bool = false,
        clearLetter: Bool = false,
        clearWithFilter: Bool = false
    ) async {
        boundModel = model
        if let shelf { libraryShelf = shelf }
        if clearFilter {
            libraryFilter = nil
            if sort == nil { librarySort = nil }
        } else if let filter {
            libraryFilter = filter
            if sort == nil { librarySort = nil }
        } else if shelf != nil {
            libraryFilter = nil
        }
        if let sort { librarySort = sort }
        if let q { libraryQuery = q }
        if clearLetter {
            libraryFromLetter = nil
        } else if let fromLetter {
            libraryFromLetter = fromLetter
        } else if shelf != nil {
            libraryFromLetter = nil
        }
        if clearWithFilter {
            libraryWith = nil
        } else if let withFilter {
            libraryWith = withFilter
        } else if shelf != nil {
            libraryWith = nil
        }
        libraryBeforeCount = 0

        let screen = currentLibraryScreen(cursor: nil, before: nil)
        if library == nil || library?.shelf != libraryShelf || library?.filter != libraryFilter,
           let cached = model.stored(screen) {
            library = cached
        }
        libraryRequestID += 1
        let requestID = libraryRequestID
        loadingLibrary = true
        libraryError = nil
        defer {
            if requestID == libraryRequestID {
                loadingLibrary = false
            }
        }
        do throws(LoadError) {
            let page = try await model.load(screen)
            guard requestID == libraryRequestID else { return }
            library = page
            syncLibraryQuery(from: page)
        } catch {
            guard requestID == libraryRequestID else { return }
            if library == nil {
                libraryError = error
            }
        }
    }

    public func selectShelf(_ shelf: ProfileLibrary.Shelf, model: AppModel) async {
        libraryFilter = nil
        libraryFromLetter = nil
        libraryQuery = ""
        librarySort = nil
        libraryWith = nil
        libraryBeforeCount = 0
        await loadLibrary(model: model, shelf: shelf, filter: nil, fromLetter: nil, withFilter: nil)
    }

    public func loadMoreLibrary(model: AppModel) async {
        boundModel = model
        guard let current = library, let nextCursor = current.nextCursor, !loadingMoreLibrary else { return }
        loadingMoreLibrary = true
        defer { loadingMoreLibrary = false }
        let screen = currentLibraryScreen(cursor: nextCursor, before: nil)
        do throws(LoadError) {
            let page = try await model.load(screen)
            var merged = current
            let seen = Set(merged.items.map(\.id))
            merged.items.append(contentsOf: page.items.filter { !seen.contains($0.id) })
            merged.nextCursor = page.nextCursor
            library = merged
        } catch {
            // Keep loaded items on transient pagination error.
        }
    }

    public func loadEarlierLibrary(model: AppModel) async {
        boundModel = model
        guard let current = library, current.before > 0, !loadingMoreLibrary else { return }
        loadingMoreLibrary = true
        defer { loadingMoreLibrary = false }
        let nextBefore = current.before
        let screen = Screen<ProfileLibrary>.profileLibrary(
            username: username,
            shelf: current.shelf,
            filter: current.filter,
            sort: current.sort,
            q: current.q.isEmpty ? nil : current.q,
            fromLetter: current.fromLetter,
            withFilter: current.withFilter,
            before: nextBefore
        )
        do throws(LoadError) {
            let page = try await model.load(screen)
            var merged = current
            let existing = Set(merged.items.map(\.id))
            let prepended = page.items.filter { !existing.contains($0.id) }
            merged.items = prepended + merged.items
            merged.before = page.before
            merged.earlierLabel = page.earlierLabel
            library = merged
        } catch {
            // Keep existing items on transient failure.
        }
    }

    @discardableResult
    public func applyBulk(
        action: ProfileLibrary.BulkActionKind,
        seriesIds: [Int],
        model: AppModel
    ) async -> ProfileBulkResult? {
        boundModel = model
        guard !seriesIds.isEmpty, !isApplyingBulk else { return nil }
        isApplyingBulk = true
        defer { isApplyingBulk = false }
        do {
            let result = try await model.applyBulkLibrary(action: action, seriesIds: seriesIds)
            model.profileStore.notifyLibraryChanged()
            await loadLibrary(model: model, shelf: libraryShelf)
            return result
        } catch {
            return nil
        }
    }

    // MARK: - Calendar

    public func loadCalendar(model: AppModel, force: Bool = false) async {
        boundModel = model
        if calendar == nil, let cached = model.stored(.profileCalendar(username: username)) {
            applyCalendar(cached)
        }
        if !force, calendar != nil, seenMutationGeneration == model.profileStore.mutationGeneration {
            return
        }
        loadingCalendar = true
        calendarError = nil
        defer { loadingCalendar = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCalendar(username: username))
            applyCalendar(fresh)
        } catch {
            if calendar == nil {
                calendarError = error
            }
        }
    }

    // MARK: - History

    public func loadHistory(
        model: AppModel,
        from: ProfileWatchSource? = nil,
        clearSource: Bool = false,
        month: String? = nil,
        clearMonth: Bool = false
    ) async {
        boundModel = model
        if clearSource {
            historyFrom = nil
        } else if let from {
            historyFrom = from
        }
        if clearMonth {
            historyMonth = nil
        } else if let month {
            historyMonth = month
        }

        let screen = Screen<ProfileHistory>.profileHistory(
            username: username,
            from: historyFrom,
            month: historyMonth
        )
        if history == nil, let cached = model.stored(screen) {
            history = cached
        }
        loadingHistory = true
        historyError = nil
        defer { loadingHistory = false }
        do throws(LoadError) {
            history = try await model.load(screen)
        } catch {
            if history == nil {
                historyError = error
            }
        }
    }

    public func loadMoreHistory(model: AppModel) async {
        boundModel = model
        guard let current = history, let nextCursor = current.nextCursor, !loadingMoreHistory else { return }
        loadingMoreHistory = true
        defer { loadingMoreHistory = false }
        let screen = Screen<ProfileHistory>.profileHistory(
            username: username,
            from: historyFrom,
            month: historyMonth,
            cursor: nextCursor
        )
        do throws(LoadError) {
            let page = try await model.load(screen)
            history = Self.mergeHistory(existing: current, nextPage: page)
        } catch {
            // Keep existing diary rows on transient failure.
        }
    }

    // MARK: - Circle & Social

    public func loadCircle(model: AppModel, force: Bool = false) async {
        boundModel = model
        if circle == nil, let cached = model.stored(.profileCircle(username: username)) {
            circle = cached
        }
        if !force, circle != nil, seenMutationGeneration == model.profileStore.mutationGeneration {
            return
        }
        loadingCircle = true
        circleError = nil
        defer { loadingCircle = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCircle(username: username))
            circle = fresh
            if let followers = fresh.visitorFollowers {
                socialPages[.followers] = followers
            }
            if let following = fresh.visitorFollowing {
                socialPages[.following] = following
            }
        } catch {
            if circle == nil {
                circleError = error
            }
        }
    }

    public func loadSocialPage(
        kind: ProfileSocialKind,
        model: AppModel,
        more: Bool = false
    ) async {
        boundModel = model
        let existing = socialPages[kind]
        if more, existing?.nextCursor == nil { return }
        loadingSocialKind = kind
        defer { loadingSocialKind = nil }
        do {
            let page = try await model.loadSocialPage(
                username: username,
                kind: kind,
                cursor: more ? existing?.nextCursor : nil
            )
            if more, var current = existing {
                let seen = Set(current.items.map(\.id))
                current.items.append(contentsOf: page.items.filter { !seen.contains($0.id) })
                current.nextCursor = page.nextCursor
                socialPages[kind] = current
            } else {
                socialPages[kind] = page
            }
        } catch {
            // Leave existing sheet list intact on transient failure.
        }
    }

    // MARK: - Stats

    public func loadStats(year: Int? = nil, model: AppModel, force: Bool = false) async {
        boundModel = model
        let targetYear = year ?? selectedStatsYear
        selectedStatsYear = targetYear
        let screen = Screen<ProfileStats>.profileStats(username: username, year: targetYear)
        if stats?.year != targetYear, let cached = model.stored(screen) {
            stats = cached
            if cached.isCurrentYear {
                currentYear = cached.year
            }
        }
        if !force, stats?.year == targetYear, seenMutationGeneration == model.profileStore.mutationGeneration {
            return
        }
        statsRequestID += 1
        let requestID = statsRequestID
        loadingStats = true
        statsError = nil
        defer {
            if requestID == statsRequestID {
                loadingStats = false
            }
        }
        do throws(LoadError) {
            let fresh = try await model.load(screen)
            guard requestID == statsRequestID else { return }
            stats = fresh
            if fresh.isCurrentYear {
                currentYear = fresh.year
            }
        } catch {
            guard requestID == statsRequestID else { return }
            if stats == nil || stats?.year != targetYear {
                statsError = error
            }
        }
    }

    // MARK: - Private Helpers

    private func currentLibraryScreen(cursor: String?, before: Int?) -> Screen<ProfileLibrary> {
        .profileLibrary(
            username: username,
            shelf: libraryShelf,
            filter: libraryFilter,
            sort: librarySort,
            q: libraryQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : libraryQuery,
            fromLetter: libraryFromLetter,
            withFilter: libraryWith,
            cursor: cursor,
            before: before
        )
    }

    private func syncLibraryQuery(from page: ProfileLibrary) {
        libraryShelf = page.shelf
        libraryFilter = page.filter
        librarySort = page.sort
        libraryQuery = page.q
        libraryFromLetter = page.fromLetter
        libraryWith = page.withFilter
    }

    private func applyCalendar(_ fresh: ProfileCalendar) {
        calendar = fresh
        if selectedCalendarMonth == nil || !fresh.months.contains(where: { $0.key == selectedCalendarMonth }) {
            let todayMonth = String(fresh.today.prefix(7))
            if fresh.months.contains(where: { $0.key == todayMonth }) {
                selectedCalendarMonth = todayMonth
            } else {
                selectedCalendarMonth = fresh.months.first?.key
            }
        }
    }

    private var synthesizedIdentity: ProfileIdentity? {
        guard let library else { return nil }
        return ProfileIdentity(
            createdAt: "",
            episodesCount: library.episodesCount,
            finishedCount: library.finishedCount,
            followersCount: circle?.followerCount ?? 0,
            following: nil,
            followingCount: circle?.followingCount ?? 0,
            followsYou: false,
            id: "",
            isDayZero: false,
            isOwner: library.isOwner,
            username: library.username,
            watchesOn: [],
            watchesOnExtra: 0
        )
    }

    private static func mergeHistory(existing: ProfileHistory, nextPage: ProfileHistory) -> ProfileHistory {
        var merged = existing
        for incomingMonth in nextPage.months {
            if let monthIndex = merged.months.firstIndex(where: { $0.key == incomingMonth.key }) {
                var targetMonth = merged.months[monthIndex]
                for incomingDay in incomingMonth.days {
                    if let dayIndex = targetMonth.days.firstIndex(where: { $0.key == incomingDay.key }) {
                        let seen = Set(targetMonth.days[dayIndex].rows.map(\.id))
                        targetMonth.days[dayIndex].rows.append(contentsOf: incomingDay.rows.filter { !seen.contains($0.id) })
                    } else {
                        targetMonth.days.append(incomingDay)
                    }
                }
                merged.months[monthIndex] = targetMonth
            } else {
                merged.months.append(incomingMonth)
            }
        }
        merged.nextCursor = nextPage.nextCursor
        return merged
    }
}
