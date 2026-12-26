import Foundation
import Observation

/// A profile's pages, each with its own answer.
public enum ProfileSection: String, Sendable {
    case overview
    case calendar
    case library
    case history
    case circle
    case stats
}

/// Per-profile window/route state across Overview, Calendar, Library, History,
/// Circle, and Stats. A page paints its kept answer before it reads, and
/// query/filter state is isolated per window for Duo.
@MainActor
@Observable
public final class ProfileSession {
    public let username: String
    public let region: String

    // Loaded payloads
    public internal(set) var overview: ProfileOverview?
    public internal(set) var library: ProfileLibrary?
    public internal(set) var calendar: ProfileCalendar?
    public internal(set) var history: ProfileHistory?
    public internal(set) var circle: ProfileCircle?
    /// Each year's Stats as loaded, so switching years never shows another
    /// year's numbers: `stats` is the selected year's or nil while it loads.
    public internal(set) var statsByYear: [Int: ProfileStats] = [:]
    /// The overview coming on screen, and every answer except one after a
    /// write made on it: its blocks may take new places then, never under a
    /// finger (`ProfileLaneColumns`).
    public private(set) var overviewOpenings = 0
    /// Bumped on every new calendar answer, so views can rebuild what they
    /// derive from it on an Int instead of comparing whole calendars.
    public internal(set) var calendarRevision = 0

    // Inline season ledger & paginated social sheets
    public internal(set) var activeLedger: ProfileLedger?
    public internal(set) var loadingLedgerSeriesId: Int?
    public internal(set) var socialPages: [ProfileSocialKind: ProfileSocialPage] = [:]
    public internal(set) var loadingSocialKind: ProfileSocialKind?

    // Per-tab load status
    /// The overview read in flight and how many callers wait on it, set
    /// before its first suspension: a caller asking a moment later joins it
    /// here, on the main actor. The loader's own join can't cover that
    /// moment: its request leaves its in-flight table off the main actor
    /// before this read stores the answer, so a second page asking in
    /// between sent a second request.
    @ObservationIgnored private var overviewRead: (task: Task<Void, Never>, readers: Int)?
    public internal(set) var overviewError: LoadError?
    public internal(set) var loadingMoreLibrary = false
    public internal(set) var libraryError: LoadError?
    public internal(set) var calendarError: LoadError?
    public internal(set) var loadingMoreHistory = false
    public internal(set) var historyError: LoadError?
    public internal(set) var circleError: LoadError?
    var statsErrors: [Int: LoadError] = [:]
    /// The member isn't there (a 404 on their profile: an unknown handle, or
    /// an account deleted since it was last read): nothing kept for them
    /// shows, the Library is the not-found page, as the web's 404.
    public internal(set) var memberGone = false
    /// A Came from or Jump pick is reading: the diary shown is the last
    /// pick's, fading until the new one lands (the web's `useDiaryJump`).
    public internal(set) var historyPickPending = false
    /// Load older failed; its Try again reads the same page.
    public internal(set) var historyMoreFailed = false
    /// The Circle list whose next page failed.
    public internal(set) var socialMoreFailed: ProfileSocialKind?
    /// The selected year's failure, if its read failed and nothing is loaded for it.
    public var statsError: LoadError? { statsErrors[selectedStatsYear] }

    // Library query state
    public var libraryShelf: ProfileLibrary.Shelf?
    public var libraryFilter: ProfileLibrary.WatchingFilter?
    public var librarySort: String?
    public var libraryQuery = ""
    public var libraryFromLetter: String?
    public var libraryWith: ProfileLibrary.WithFilter?

    // Calendar UI selection state
    public var selectedCalendarMonth: String? {
        didSet {
            guard let oldValue, let selectedCalendarMonth, oldValue != selectedCalendarMonth else { return }
            calendarMonthStep = selectedCalendarMonth > oldValue ? 1 : -1
        }
    }
    /// The way the last month change went (+1 later, −1 earlier; 0 before
    /// any): the month card rolls that way whatever changed the month (the
    /// toolbar's ‹ › and Today, a swipe, a panel pick), in the same update.
    public private(set) var calendarMonthStep = 0
    public var selectedCalendarDay: String?
    /// The months panel's "No date yet": each press asks the page to
    /// scroll to its No date yet section.
    public var calendarNoDateJumps = 0
    /// A day's tap and Today: each asks the closed page to bring the picked
    /// day's list, under the month and below the screen, into view.
    public internal(set) var calendarDayReveals = 0
    /// Asked for before the page or its calendar was there.
    public internal(set) var calendarRevealWaits = false

    // History query state: what was asked (the web's URL), and what the
    // diary shown answered, which may differ while a pick reads or after it
    // failed.
    public var historyFrom: ProfileWatchSource?
    public var historyMonth: String?
    var historyShown: HistoryQuery?

    // Stats active year
    public internal(set) var currentYear: Int
    public var selectedStatsYear: Int
    /// The year in series by Most hours instead of In order watched: Your
    /// year's Filter sheet sets it (the page's one place for its choices).
    public var statsShowsByHours = false
    /// A member's Circle shows who they follow or who follows them: the
    /// Circle's Filter sheet picks it.
    public var circleVisitorKind = ProfileSocialKind.following

    // Mutation busy flags
    /// The header's follow write is in flight.
    public var isTogglingFollow: Bool {
        boundModel?.profileStore.isFollowPending(username) ?? false
    }
    public internal(set) var isApplyingBulk = false
    /// What an answer had seen as it landed: a page reads again on its next
    /// appearance after a write landed elsewhere, or on another UTC day.
    struct Seen {
        /// The write generation (`ProfileStore.mutationGeneration`).
        let generation: Int
        let at: Date
    }

    @ObservationIgnored private var seen: [ProfileSection: Seen] = [:]
    /// Stats' answers, one per year.
    @ObservationIgnored var seenStats: [Int: Seen] = [:]
    /// Per page, the reads that left and the last one shown, in order: an
    /// answer that left before the one shown never replaces it.
    @ObservationIgnored private var reads: [ProfileSection: (left: Int, shown: Int)] = [:]
    @ObservationIgnored var libraryRequestID = 0
    @ObservationIgnored var historyRequestID = 0
    /// Pages being tried again (`retry`): their failure stands until the
    /// answer lands, so the failed card stays with its busy Try again.
    @ObservationIgnored var retrying: Set<ProfileSection> = []

    public init(
        username: String,
        region: String = Locale.appRegion,
        currentYear: Int = ProfileSession.utcYear()
    ) {
        self.username = username.handleKey
        self.region = Locale.regionCode(region)
        self.currentYear = currentYear
        self.selectedStatsYear = currentYear
    }

    /// The year as the web picks it: UTC's, whatever the phone's zone, so
    /// around New Year the app never asks for a year the server hasn't begun.
    public nonisolated static func utcYear(at date: Date = .now) -> Int {
        Calendar.utcGregorian.component(.year, from: date)
    }

    // MARK: - The device's copies

    /// A session made before the member is known (the Library's first
    /// frame): its pages draw their placeholder answers and it reads nothing.
    public var isUnnamed: Bool { username.isEmpty }

    /// Brings every page's kept answer in, read and decoded off the main
    /// thread, so a page picked from the menu has it in its first frame. A
    /// page that read for itself meanwhile keeps what it has. No shelf: each
    /// has its own copy, painted as it is read (`loadLibrary`).
    public func hydrateCached(model: AppModel) async {
        if let kept = await kept(.profileOverview(username: username, region: region), model: model), overview == nil {
            paint(kept)
        }
        if let kept = await kept(.profileCalendar(username: username, region: region), model: model), calendar == nil {
            applyCalendar(kept)
        }
        if let kept = await kept(.profileHistory(username: username), model: model), history == nil,
           historyFrom == nil, historyMonth == nil {
            history = kept
            historyShown = HistoryQuery(from: nil, month: nil)
        }
        if let kept = await kept(.profileCircle(username: username), model: model), circle == nil {
            circle = kept
        }
        if let kept = await kept(.profileStats(username: username, year: selectedStatsYear), model: model),
           statsByYear[kept.year] == nil {
            storeStats(kept)
        }
    }

    /// Nil too once nobody waits for it, or the member turned out gone.
    private func kept<Value>(_ screen: Screen<Value>, model: AppModel) async -> Value? {
        let value = await model.restore(screen)
        return Task.isCancelled || memberGone ? nil : value
    }

    private func paint(_ kept: ProfileOverview) {
        overview = kept
        activeLedger = activeLedger ?? kept.owner?.seasonLedger?.active
    }

    // MARK: - Resolved Identity Across Tabs

    /// The selected year's Stats; nil while that year loads or after it failed.
    public var stats: ProfileStats? { statsByYear[selectedStatsYear] }

    /// The latest loaded year's Stats, whichever year: what the year picker
    /// and the header read while the selected year loads.
    public var anyStats: ProfileStats? {
        stats ?? statsByYear.max { $0.key < $1.key }?.value
    }

    /// Who the member is, from the profile's own answer (Overview's, or a
    /// year's Stats): their lines, follow state and services. Nil until one
    /// lands, so nothing draws a value the app doesn't have (a Library
    /// answer knows no followers, Member since or services).
    public var identity: ProfileIdentity? {
        guard var base = overview?.identity ?? anyStats?.identity else { return nil }
        // A press in flight, then the last one saved. An answer from before it
        // has its count moved by one; one that already holds it stands as read.
        if let following = boundModel?.profileStore.livePress(for: username) {
            if following != (base.following ?? false) {
                base.followersCount = max(0, base.followersCount + (following ? 1 : -1))
            }
            base.following = following
        }
        return base
    }

    /// Whether this page's answer predates the latest write or the UTC day
    /// (its Today, its day words: the web reads a profile on every visit).
    public func isStale(_ section: ProfileSection, model: AppModel) -> Bool {
        isStale(seen[section], model: model)
    }

    /// `daily: false` for an answer no day changes (a past year's Stats).
    func isStale(_ seen: Seen?, daily: Bool = true, model: AppModel) -> Bool {
        guard let seen, seen.generation == model.profileStore.mutationGeneration else { return true }
        return daily && !RelativeDate.sameUTCDay(seen.at, model.services.now())
    }

    /// The page's answer landed, having seen this write generation.
    func noteSeen(_ section: ProfileSection, generation: Int, model: AppModel) {
        seen[section] = Seen(generation: generation, at: model.services.now())
    }

    /// A page's read leaves: its number, for `shows(_:read:)`.
    func leaves(_ section: ProfileSection) -> Int {
        reads[section, default: (0, 0)].left += 1
        return reads[section, default: (0, 0)].left
    }

    /// Whether a read's answer is the page's newest, now that it landed.
    func shows(_ section: ProfileSection, read: Int) -> Bool {
        guard read > reads[section, default: (0, 0)].shown else { return false }
        reads[section, default: (0, 0)].shown = read
        return true
    }

    @ObservationIgnored weak var boundModel: AppModel?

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
    /// `inPlace`: the write was made on the page, so its blocks stay put.
    public func loadOverview(model: AppModel, force: Bool = false, joining: Bool = true, inPlace: Bool = false) async {
        guard !isUnnamed, !memberGone else { return }
        boundModel = model
        if overview == nil, let cached = model.stored(.profileOverview(username: username, region: region)) {
            paint(cached)
        }
        if !force, overview != nil, !isStale(.overview, model: model) {
            return
        }
        if joining, let overviewRead {
            await wait(for: overviewRead.task)
            return
        }
        // Read before the request: a write landing while it's out isn't seen.
        let generation = model.profileStore.mutationGeneration
        clearFailure(.overview) { overviewError = nil }
        let number = leaves(.overview)
        let read = Task { await readOverview(model: model, joining: joining, inPlace: inPlace, generation: generation, read: number) }
        overviewRead = (read, 0)
        await wait(for: read)
        if overviewRead?.task == read {
            overviewRead = nil
        }
    }

    /// Waits on the shared read. A caller called off (its page went away)
    /// leaves it, and the last one to leave calls the read off, as the
    /// loader does for its own waiters.
    private func wait(for read: Task<Void, Never>) async {
        if overviewRead?.task == read { overviewRead?.readers += 1 }
        await withTaskCancellationHandler {
            await read.value
        } onCancel: {
            Task { @MainActor in self.leaveOverviewRead(read) }
        }
    }

    private func leaveOverviewRead(_ read: Task<Void, Never>) {
        guard overviewRead?.task == read else { return }
        overviewRead?.readers -= 1
        guard overviewRead?.readers == 0 else { return }
        // Forgotten before it dies: a page opened now reads for itself
        // instead of waiting on a read that brings nothing.
        overviewRead = nil
        read.cancel()
    }

    public func overviewAppeared() { overviewOpenings += 1 }

    private func readOverview(model: AppModel, joining: Bool, inPlace: Bool, generation: Int, read: Int) async {
        do throws(LoadError) {
            let fresh = try await model.load(.profileOverview(username: username, region: region), joining: joining)
            guard shows(.overview, read: read) else { return }
            overview = fresh
            if !inPlace { overviewOpenings += 1 }
            overviewError = nil
            model.recordLanes(fresh, username: username)
            if fresh.identity.isOwner {
                model.recordFollowing(count: fresh.identity.followingCount)
            }
            if let ledger = fresh.owner?.seasonLedger?.active {
                activeLedger = ledger
            } else if fresh.owner?.seasonLedger?.shows.isEmpty == true {
                activeLedger = nil
            }
            noteSeen(.overview, generation: generation, model: model)
        } catch {
            if error.isCancellation { return }
            if noteGone(error) { return }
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

    // MARK: - Page loads

    /// A page's read on appearing (`force` false: it joins a read in flight
    /// and skips a fresh answer) or after a write (`force`: it never joins).
    public func load(_ section: ProfileSection, model: AppModel, force: Bool) async {
        let joining = !force
        switch section {
        case .overview: await loadOverview(model: model, force: force, joining: joining, inPlace: force)
        case .calendar: await loadCalendar(model: model, force: force, joining: joining)
        case .library:
            if force || library == nil || isStale(.library, model: model) {
                await loadLibrary(model: model, joining: joining)
            }
        case .history:
            if force || history == nil || isStale(.history, model: model) {
                await loadHistory(model: model, joining: joining)
            }
        case .circle: await loadCircle(model: model, force: force, joining: joining)
        case .stats: await loadStats(model: model, force: force, joining: joining)
        }
    }

    /// A failed page's Try again (the web's `TryAgain` in a transition): the
    /// page read again, its failure standing until the answer lands rather
    /// than giving way to the ghost, so the card shows "Loading…" meanwhile.
    public func retry(_ section: ProfileSection, model: AppModel) async {
        retrying.insert(section)
        defer { retrying.remove(section) }
        await load(section, model: model, force: true)
    }

    /// A page with nothing kept to draw, and no connection to read it with.
    public func isOffline(_ section: ProfileSection) -> Bool {
        let failure = switch section {
        case .overview: overview == nil ? overviewError : nil
        case .calendar: calendar == nil ? calendarError : nil
        // Another shelf's tiles are nothing kept for the one asked for.
        case .library: library == nil || library?.shelf != (libraryShelf ?? library?.shelf) ? libraryError : nil
        case .history: history == nil ? historyError : nil
        case .circle: circle == nil ? circleError : nil
        case .stats: stats == nil ? statsError : nil
        }
        return failure.map { PageFailure($0) == .offline } ?? false
    }

    /// A read's start clears the page's last failure, except under `retry`
    /// and offline: that page stays up until an answer lands.
    func clearFailure(_ section: ProfileSection, _ clear: () -> Void) {
        if !retrying.contains(section), !isOffline(section) { clear() }
    }

    /// A page with the profile header: its identity rides on Overview's
    /// answer, so a subpage starts its own read beside that one, never after it.
    public func loadWithIdentity(_ section: ProfileSection, model: AppModel, force: Bool) async {
        if identity == nil && section != .overview && section != .stats {
            async let identityLoad: Void = loadOverview(model: model, force: false)
            await load(section, model: model, force: force)
            await identityLoad
        } else {
            await load(section, model: model, force: force)
        }
    }

    // MARK: - Follow Toggle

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

    // MARK: - A member who is gone

    /// A page's read said the member isn't there (404): everything kept for
    /// them goes (the loader drops its copies too), so no page shows a
    /// member who is gone. True when it was that.
    func noteGone(_ error: LoadError) -> Bool {
        guard error == .api(.notFound) else { return false }
        // Your own handle isn't a member who's gone: `/me` settles a rename
        // or a deleted account (`AccountGone`); until then each part says
        // it didn't load, never a page that pulses for good.
        if let boundModel, isOwnProfile(model: boundModel) { return false }
        memberGone = true
        overview = nil
        library = nil
        calendar = nil
        history = nil
        historyShown = nil
        circle = nil
        statsByYear = [:]
        statsErrors = [:]
        activeLedger = nil
        socialPages = [:]
        overviewError = nil
        libraryError = nil
        calendarError = nil
        historyError = nil
        circleError = nil
        return true
    }
}

extension ProfileSession {
    /// The profile is the signed-in member's own: its placeholders are the owner's.
    public func isOwnProfile(model: AppModel) -> Bool {
        guard let me = model.me?.username else { return false }
        return me.caseInsensitiveCompare(username) == .orderedSame
    }
}
