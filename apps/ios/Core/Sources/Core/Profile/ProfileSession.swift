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
    /// Each year's Stats as loaded, so switching years never shows another
    /// year's numbers: `stats` is the selected year's or nil while it loads.
    public private(set) var statsByYear: [Int: ProfileStats] = [:]
    /// Bumped on every new calendar answer, so views can rebuild what they
    /// derive from it on an Int instead of comparing whole calendars.
    public private(set) var calendarRevision = 0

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
    private var statsErrors: [Int: LoadError] = [:]
    /// The selected year's failure, if its read failed and nothing is loaded for it.
    public var statsError: LoadError? { statsErrors[selectedStatsYear] }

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
    /// The header's follow write is in flight.
    public var isTogglingFollow: Bool {
        boundModel?.profileStore.isFollowPending(username) ?? false
    }
    public private(set) var isApplyingBulk = false
    public private(set) var isSavingProviders = false
    /// Per page, the write generation (`ProfileStore.mutationGeneration`)
    /// its last answer had seen: a page reloads on its next appearance after
    /// a write landed elsewhere. Stats keeps one per year.
    @ObservationIgnored private var seenGeneration: [ProfileSection: Int] = [:]
    @ObservationIgnored private var seenStatsGeneration: [Int: Int] = [:]
    @ObservationIgnored private var libraryRequestID = 0
    @ObservationIgnored private var historyRequestID = 0
    @ObservationIgnored private var statsRequestID = 0

    public init(
        username: String,
        region: String = Locale.appRegion,
        currentYear: Int = Calendar(identifier: .gregorian).component(.year, from: .now)
    ) {
        self.username = username.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
        self.region = Locale.regionCode(region)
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
                activeLedger = cached.owner?.seasonLedger?.active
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
                storeStats(cached)
            }
        }
    }

    // MARK: - Resolved Identity Across Tabs

    /// The selected year's Stats; nil while that year loads or after it failed.
    public var stats: ProfileStats? { statsByYear[selectedStatsYear] }

    /// The latest loaded year's Stats, whichever year: what the year picker
    /// and the header read while the selected year loads.
    public var anyStats: ProfileStats? {
        stats ?? statsByYear.max { $0.key < $1.key }?.value
    }

    public var identity: ProfileIdentity? {
        let base = overview?.identity
            ?? anyStats?.identity
            ?? synthesizedIdentity
        guard var base else { return nil }
        if let liveFollow = modelFollowOverride {
            base.following = liveFollow.following
            base.followersCount = liveFollow.followerCount
        }
        // A press in flight shows at once, its count moved by one.
        if let pending = boundModel?.profileStore.pendingFollow[username],
           pending != (base.following ?? false) {
            base.followersCount = max(0, base.followersCount + (pending ? 1 : -1))
            base.following = pending
        }
        return base
    }

    /// Whether this page's answer predates the latest write.
    public func isStale(_ section: ProfileSection, model: AppModel) -> Bool {
        seenGeneration[section] != model.profileStore.mutationGeneration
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

    /// `joining: false` after a write: a read already in flight may predate it.
    public func loadOverview(model: AppModel, force: Bool = false, joining: Bool = true) async {
        boundModel = model
        if overview == nil, let cached = model.stored(.profileOverview(username: username, region: region)) {
            overview = cached
            activeLedger = activeLedger ?? cached.owner?.seasonLedger?.active
        }
        if !force, overview != nil, !isStale(.overview, model: model) {
            return
        }
        // Read before the request: a write landing while it's out isn't seen.
        let generation = model.profileStore.mutationGeneration
        loadingOverview = true
        overviewError = nil
        defer { loadingOverview = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileOverview(username: username, region: region), joining: joining)
            overview = fresh
            if fresh.identity.isOwner {
                model.recordFollowing(count: fresh.identity.followingCount)
            }
            if let ledger = fresh.owner?.seasonLedger?.active {
                activeLedger = ledger
            } else if fresh.owner?.seasonLedger?.shows.isEmpty == true {
                activeLedger = nil
            }
            seenGeneration[.overview] = generation
        } catch {
            if overview == nil {
                overviewError = error
            }
        }
    }

    public func selectLedger(seriesID: Int, model: AppModel) async {
        boundModel = model
        if activeLedger?.seriesId == seriesID { return }
        if overview?.owner?.seasonLedger?.active?.seriesId == seriesID,
           let preset = overview?.owner?.seasonLedger?.active {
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

    /// Follows or unfollows this profile's member from its header.
    public func toggleFollow(model: AppModel) async -> Bool {
        boundModel = model
        guard let current = identity, !current.isOwner else { return false }
        return await toggleFollow(username, currentlyFollowing: current.following ?? false, model: model)
    }

    /// Follows or unfollows `target` (the header, a Circle row, a Social
    /// sheet row): every place showing them flips at once
    /// (`ProfileStore.pendingFollow`) and flips back if the write fails.
    /// True unless the write failed.
    public func toggleFollow(_ target: String, currentlyFollowing: Bool, model: AppModel) async -> Bool {
        boundModel = model
        let store = model.profileStore
        guard !store.isFollowPending(target) else { return true }
        store.beginFollow(target, following: !currentlyFollowing)
        defer { store.endFollow(target) }
        do {
            let confirmed = if currentlyFollowing {
                try await model.unfollow(username: target)
            } else {
                try await model.follow(username: target)
            }
            store.recordFollow(confirmed, username: target)
            model.recordFollowChange(following: !currentlyFollowing)
            return true
        } catch {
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
        clearWithFilter: Bool = false,
        joining: Bool = true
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
        let generation = model.profileStore.mutationGeneration
        // A page still loading for the old query lands nowhere (its id is
        // stale), so it mustn't hold back the new query's first page.
        loadingMoreLibrary = false
        loadingLibrary = true
        libraryError = nil
        defer {
            if requestID == libraryRequestID {
                loadingLibrary = false
            }
        }
        do throws(LoadError) {
            let page = try await model.load(screen, joining: joining)
            guard requestID == libraryRequestID else { return }
            library = page
            syncLibraryQuery(from: page)
            seenGeneration[.library] = generation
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
        let requestID = libraryRequestID
        loadingMoreLibrary = true
        defer {
            if requestID == libraryRequestID { loadingMoreLibrary = false }
        }
        let screen = currentLibraryScreen(cursor: nextCursor, before: nil)
        do throws(LoadError) {
            let page = try await model.load(screen)
            // Another shelf, filter or query loaded meanwhile: this page is its predecessor's.
            guard requestID == libraryRequestID, let current = library else { return }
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
        let requestID = libraryRequestID
        loadingMoreLibrary = true
        defer {
            if requestID == libraryRequestID { loadingMoreLibrary = false }
        }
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
            guard requestID == libraryRequestID, let current = library else { return }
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
        // The route takes 1 to `LibrarySelection.max` series: a selection never holds more.
        guard !seriesIds.isEmpty, seriesIds.count <= LibrarySelection.max, !isApplyingBulk else { return nil }
        isApplyingBulk = true
        defer { isApplyingBulk = false }
        do {
            let result = try await model.applyBulkLibrary(action: action, seriesIds: seriesIds)
            // The shell reloads whichever page shows (Library or Overview) on
            // this bump; a reload here too read the Library from Overview.
            model.profileStore.notifyLibraryChanged()
            return result
        } catch {
            return nil
        }
    }

    // MARK: - Calendar

    public func loadCalendar(model: AppModel, force: Bool = false, joining: Bool = true) async {
        boundModel = model
        if calendar == nil, let cached = model.stored(.profileCalendar(username: username)) {
            applyCalendar(cached)
        }
        if !force, calendar != nil, !isStale(.calendar, model: model) {
            return
        }
        let generation = model.profileStore.mutationGeneration
        loadingCalendar = true
        calendarError = nil
        defer { loadingCalendar = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCalendar(username: username), joining: joining)
            applyCalendar(fresh)
            seenGeneration[.calendar] = generation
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
        clearMonth: Bool = false,
        joining: Bool = true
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
        historyRequestID += 1
        let requestID = historyRequestID
        let generation = model.profileStore.mutationGeneration
        loadingMoreHistory = false
        loadingHistory = true
        historyError = nil
        defer {
            if requestID == historyRequestID { loadingHistory = false }
        }
        do throws(LoadError) {
            let fresh = try await model.load(screen, joining: joining)
            guard requestID == historyRequestID else { return }
            history = fresh
            seenGeneration[.history] = generation
        } catch {
            guard requestID == historyRequestID else { return }
            if history == nil {
                historyError = error
            }
        }
    }

    public func loadMoreHistory(model: AppModel) async {
        boundModel = model
        guard let current = history, let nextCursor = current.nextCursor, !loadingMoreHistory else { return }
        let requestID = historyRequestID
        loadingMoreHistory = true
        defer {
            if requestID == historyRequestID { loadingMoreHistory = false }
        }
        let screen = Screen<ProfileHistory>.profileHistory(
            username: username,
            from: historyFrom,
            month: historyMonth,
            cursor: nextCursor
        )
        do throws(LoadError) {
            let page = try await model.load(screen)
            // A new source or month loaded meanwhile: this page is the old one's.
            guard requestID == historyRequestID, let current = history else { return }
            history = Self.mergeHistory(existing: current, nextPage: page)
        } catch {
            // Keep existing diary rows on transient failure.
        }
    }

    // MARK: - Circle & Social

    public func loadCircle(model: AppModel, force: Bool = false, joining: Bool = true) async {
        boundModel = model
        if circle == nil, let cached = model.stored(.profileCircle(username: username)) {
            circle = cached
        }
        if !force, circle != nil, !isStale(.circle, model: model) {
            return
        }
        let generation = model.profileStore.mutationGeneration
        loadingCircle = true
        circleError = nil
        defer { loadingCircle = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCircle(username: username), joining: joining)
            circle = fresh
            if fresh.isOwner {
                model.recordFollowing(count: fresh.followingCount)
            }
            seenGeneration[.circle] = generation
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

    public func loadStats(year: Int? = nil, model: AppModel, force: Bool = false, joining: Bool = true) async {
        boundModel = model
        let targetYear = year ?? selectedStatsYear
        selectedStatsYear = targetYear
        let screen = Screen<ProfileStats>.profileStats(username: username, year: targetYear)
        if statsByYear[targetYear] == nil, let cached = model.stored(screen) {
            storeStats(cached)
        }
        if !force, statsByYear[targetYear] != nil,
           seenStatsGeneration[targetYear] == model.profileStore.mutationGeneration {
            return
        }
        let generation = model.profileStore.mutationGeneration
        statsRequestID += 1
        let requestID = statsRequestID
        loadingStats = true
        statsErrors[targetYear] = nil
        defer {
            if requestID == statsRequestID {
                loadingStats = false
            }
        }
        do throws(LoadError) {
            // Kept under its own year even when another year was picked meanwhile.
            storeStats(try await model.load(screen, joining: joining))
            seenStatsGeneration[targetYear] = generation
        } catch {
            if statsByYear[targetYear] == nil {
                statsErrors[targetYear] = error
            }
        }
    }

    private func storeStats(_ fresh: ProfileStats) {
        statsByYear[fresh.year] = fresh
        statsErrors[fresh.year] = nil
        if fresh.isCurrentYear {
            currentYear = fresh.year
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
        calendarRevision &+= 1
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
                        for incomingRow in incomingDay.rows {
                            let rows = targetMonth.days[dayIndex].rows
                            if let rowIndex = rows.firstIndex(where: { $0.id == incomingRow.id }) {
                                // The page boundary split this series' day: one row, both halves.
                                targetMonth.days[dayIndex].rows[rowIndex] = rows[rowIndex].merging(incomingRow)
                            } else {
                                targetMonth.days[dayIndex].rows.append(incomingRow)
                            }
                        }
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
