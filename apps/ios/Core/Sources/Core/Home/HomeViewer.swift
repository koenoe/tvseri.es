import Foundation
import Observation
import Synchronization

/// Lightweight pre-paint layout hint persisted in `UserDefaults` (matching web's
/// `data-home-slot` / `data-home-week` cookies) so Home and Series Hero reserve
/// the exact personal slot heights on frame 0 before `/api/app/home/me` returns.
public struct HomeSlotHint: Codable, Equatable, Sendable {
    public enum TopSlot: String, Codable, Sendable {
        case none
        case continueWatching
        case getStarted
    }

    public var topSlot: TopSlot
    public var thisWeekCount: Int
    public var hasBecauseYouWatched: Bool
    public var hasMoreGenre: Bool
    public var hasIfYouLiked: Bool
    /// Series IDs in the member's library (watched / watching / watchlist / stopped)
    /// used as a pre-paint hint on `SeriesHero` so tracked shows never flash `SeenBeforePrompt`.
    public var trackedIds: [Int]
    /// Whether this viewer's library hint has been populated at least once (`data-show-prompt="unknown"` on web).
    public var hasLibrary: Bool
    /// Series IDs where the signed-in member already answered or has `askFirstTracking == false`.
    public var promptAnsweredIds: [Int]
    /// Series IDs where the Seen-before prompt is already satisfied (`watched ∪ inProgress ∪ started ∪ promptAnswered`).
    public var promptSuppressedIds: [Int]
    /// True only once `/home/me` has supplied `startedIds` (never from a failed `/home/me`).
    public var hasPromptLibrary: Bool

    public static let defaultsKey = "tvseries.homeSlotHint.v1"

    public init(
        topSlot: TopSlot = .none,
        thisWeekCount: Int = 0,
        hasBecauseYouWatched: Bool = false,
        hasMoreGenre: Bool = false,
        hasIfYouLiked: Bool = false,
        trackedIds: [Int] = [],
        hasLibrary: Bool = false,
        promptAnsweredIds: [Int] = [],
        promptSuppressedIds: [Int] = [],
        hasPromptLibrary: Bool = false
    ) {
        self.topSlot = topSlot
        self.thisWeekCount = thisWeekCount
        self.hasBecauseYouWatched = hasBecauseYouWatched
        self.hasMoreGenre = hasMoreGenre
        self.hasIfYouLiked = hasIfYouLiked
        self.trackedIds = trackedIds
        self.hasLibrary = hasLibrary
        self.promptAnsweredIds = promptAnsweredIds
        self.promptSuppressedIds = promptSuppressedIds
        self.hasPromptLibrary = hasPromptLibrary
    }

    private enum CodingKeys: String, CodingKey {
        case topSlot, thisWeekCount, hasBecauseYouWatched, hasMoreGenre, hasIfYouLiked
        case trackedIds, hasLibrary, promptAnsweredIds, promptSuppressedIds, hasPromptLibrary
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        topSlot = try c.decode(TopSlot.self, forKey: .topSlot)
        thisWeekCount = try c.decode(Int.self, forKey: .thisWeekCount)
        hasBecauseYouWatched = try c.decode(Bool.self, forKey: .hasBecauseYouWatched)
        hasMoreGenre = try c.decode(Bool.self, forKey: .hasMoreGenre)
        hasIfYouLiked = try c.decode(Bool.self, forKey: .hasIfYouLiked)
        trackedIds = try c.decode([Int].self, forKey: .trackedIds)
        hasLibrary = try c.decodeIfPresent(Bool.self, forKey: .hasLibrary) ?? !trackedIds.isEmpty
        promptAnsweredIds = try c.decodeIfPresent([Int].self, forKey: .promptAnsweredIds) ?? []
        promptSuppressedIds = try c.decodeIfPresent([Int].self, forKey: .promptSuppressedIds) ?? []
        hasPromptLibrary = try c.decodeIfPresent(Bool.self, forKey: .hasPromptLibrary) ?? false
    }

    public static func load(from defaults: UserDefaults = .standard) -> HomeSlotHint {
        guard let data = defaults.data(forKey: defaultsKey),
              let decoded = try? JSONDecoder().decode(HomeSlotHint.self, from: data) else {
            return HomeSlotHint()
        }
        return decoded
    }

    public func save(to defaults: UserDefaults = .standard) {
        if let data = try? JSONEncoder().encode(self) {
            defaults.set(data, forKey: Self.defaultsKey)
        }
    }

    public static func clear(from defaults: UserDefaults = .standard) {
        defaults.removeObject(forKey: defaultsKey)
    }

    public var hasTopPersonal: Bool {
        topSlot != .none || thisWeekCount > 0
    }
}

/// Holds the signed-in viewer's personal Home overlay (`/api/app/home/me`),
/// live optimistic watchlist toggles, watched IDs (for Watched poster badges),
/// hidden IDs (for discovery filtering), personalised Spotlight lines, and the
/// persisted pre-paint `HomeSlotHint` so nothing shifts when `/home/me` lands.
@MainActor
@Observable
public final class HomeViewer {
    private struct Snapshot {
        let homeMe: HomeMe?
        let watchlistIds: Set<Int>
        let watchedIds: Set<Int>
        let hiddenIds: Set<Int>
        let startedIds: Set<Int>
        let promptAnsweredIds: Set<Int>
    }

    public private(set) var homeMe: HomeMe?
    public private(set) var loadedOnce = false
    public private(set) var personalFailed = false
    public private(set) var slotHint: HomeSlotHint
    public private(set) var watchlistIds: Set<Int> = []
    public private(set) var watchedIds: Set<Int> = []
    public private(set) var inProgressIds: Set<Int> = []
    public private(set) var startedIds: Set<Int> = []
    public private(set) var hiddenIds: Set<Int> = []
    public private(set) var spotlightLines: [String: String] = [:]
    public private(set) var togglingWatchlist: Set<Int> = []
    public private(set) var promptAnsweredIds: Set<Int> = []

    private struct ActiveLoad {
        let id: UUID
        let region: String
        let generation: UInt64
        let task: Task<Void, Never>
    }

    /// Per-mutation rollback snapshots keyed by `SeriesMutation.id` so
    /// overlapping optimistic mutations never clobber each other's rollback state.
    @ObservationIgnored private var rollbackSnapshots: [UUID: Snapshot] = [:]
    @ObservationIgnored private var sessionGeneration: UInt64 = 0
    @ObservationIgnored private var loadSequence: UInt64 = 0
    @ObservationIgnored private var activeLoad: ActiveLoad?
    @ObservationIgnored private var lastRegion: String?
    @ObservationIgnored private var pendingWriteReload: Task<Void, Never>?
    @ObservationIgnored private let defaults: UserDefaults

    /// How long a write's reload waits for the next write: marking a run of
    /// episodes reloads `/home/me` once, after the last.
    static let writeReloadDelay: Duration = .milliseconds(300)

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let loaded = HomeSlotHint.load(from: defaults)
        self.slotHint = loaded
        self.promptAnsweredIds = Set(loaded.promptAnsweredIds)
    }

    /// Synchronously hydrates disk-cached `HomeMe` on launch when signed in so
    /// discovery filtering, Watched badges, Watchlist pills, and Spotlight
    /// lines are populated on frame 0 without shifting one frame later.
    public func hydrateCached(model: AppModel, region: String = Locale.current.region?.identifier ?? "US") {
        guard model.phase == .signedIn, homeMe == nil else { return }
        let screen = Screen<HomeMe>.homeMe(region: region)
        if let cached = model.stored(screen) {
            apply(cached, markLoaded: false)
        }
    }

    /// Synchronously resolves cached `HomeMe` on frame 0 if present on disk,
    /// avoiding a 1-frame skeleton flash on warm launches.
    public func resolvedHomeMe(model: AppModel, region: String = Locale.current.region?.identifier ?? "US") -> HomeMe? {
        if let homeMe { return homeMe }
        guard model.phase == .signedIn else { return nil }
        return model.stored(Screen<HomeMe>.homeMe(region: region))
    }

    /// True once the member's library hint is known for this account.
    public var hasLibraryHint: Bool {
        loadedOnce || homeMe != nil || slotHint.hasLibrary || !hiddenIds.isEmpty
    }

    /// True if the signed-in viewer's cached/hinted library already tracks `seriesID`.
    public func isTrackedHint(_ seriesID: Int) -> Bool {
        hiddenIds.contains(seriesID)
            || watchedIds.contains(seriesID)
            || watchlistIds.contains(seriesID)
            || inProgressIds.contains(seriesID)
            || slotHint.trackedIds.contains(seriesID)
    }

    /// True only once `/home/me` has returned `startedIds` (matches web's `data-show-prompt` library check).
    public var hasPromptLibrary: Bool {
        (homeMe?.startedIds != nil) || slotHint.hasPromptLibrary
    }

    /// True when the member has already started/stopped/watched this series or answered its prompt.
    /// Deliberately excludes watchlist-only series so unstarted watchlist shows keep their prompt.
    public func isPromptDone(_ seriesID: Int) -> Bool {
        watchedIds.contains(seriesID)
            || inProgressIds.contains(seriesID)
            || startedIds.contains(seriesID)
            || promptAnsweredIds.contains(seriesID)
            || slotHint.promptSuppressedIds.contains(seriesID)
    }

    /// Matches web's `data-show-prompt`: suppresses `SeenBeforePrompt` before
    /// `/series/:id/me` lands when the prompt library isn't known yet (`unknown`),
    /// the series is already started/watched/stopped, or the viewer already answered it.
    public func isPromptSuppressed(_ seriesID: Int) -> Bool {
        !hasPromptLibrary || isPromptDone(seriesID)
    }

    /// Records the latest `SeriesMe` prompt verdict so future visits reserve the
    /// right prompt state on frame 0 without waiting for `/series/:id/me`.
    public func recordSeriesMe(_ me: SeriesMe, for seriesID: Int) {
        let wasAnswered = promptAnsweredIds
        let wasStarted = startedIds
        var hintChanged = false

        if !me.askFirstTracking {
            promptAnsweredIds.insert(seriesID)
            if me.started || me.allWatched || me.remote.stop.latched {
                startedIds.insert(seriesID)
            }
            var suppressed = Set(slotHint.promptSuppressedIds)
            if suppressed.insert(seriesID).inserted {
                slotHint.promptSuppressedIds = suppressed.sorted()
                hintChanged = true
            }
        } else {
            promptAnsweredIds.remove(seriesID)
            startedIds.remove(seriesID)
            if slotHint.promptSuppressedIds.contains(seriesID) {
                slotHint.promptSuppressedIds.removeAll { $0 == seriesID }
                hintChanged = true
            }
        }

        let sortedAnswered = promptAnsweredIds.sorted()
        if slotHint.promptAnsweredIds != sortedAnswered {
            slotHint.promptAnsweredIds = sortedAnswered
            hintChanged = true
        }
        if hintChanged || promptAnsweredIds != wasAnswered || startedIds != wasStarted {
            slotHint.save(to: defaults)
        }
    }

    /// Records that a signed-in member answered or no longer needs `SeenBeforePrompt` for `seriesID`.
    public func markPromptAnswered(_ seriesID: Int) {
        var changed = promptAnsweredIds.insert(seriesID).inserted
        var suppressed = Set(slotHint.promptSuppressedIds)
        if suppressed.insert(seriesID).inserted {
            slotHint.promptSuppressedIds = suppressed.sorted()
            changed = true
        }
        let sortedAnswered = promptAnsweredIds.sorted()
        if slotHint.promptAnsweredIds != sortedAnswered {
            slotHint.promptAnsweredIds = sortedAnswered
            changed = true
        }
        if changed {
            slotHint.save(to: defaults)
        }
    }

    public func load(model: AppModel, region: String = Locale.current.region?.identifier ?? "US", force: Bool = false) async {
        await load(model: model, region: region, force: force, joining: true)
    }

    /// `joining: false` never shares a `/home/me` request already in flight,
    /// which may have left before a write landed.
    private func load(model: AppModel, region: String, force: Bool, joining: Bool) async {
        guard model.phase == .signedIn else {
            reset()
            return
        }
        let normalizedRegion = region.isEmpty ? "US" : region.uppercased()
        lastRegion = normalizedRegion
        let screen = Screen<HomeMe>.homeMe(region: normalizedRegion)
        if homeMe == nil, let cached = model.stored(screen) {
            apply(cached, markLoaded: false)
        }
        let gen = sessionGeneration
        if !force,
           let existing = activeLoad,
           existing.region == normalizedRegion,
           existing.generation == gen {
            await awaitShared(existing.task)
            return
        }
        loadSequence &+= 1
        let seq = loadSequence
        let id = UUID()
        let created = Task<Void, Never> { @MainActor [weak self] in
            defer {
                if self?.activeLoad?.id == id {
                    self?.activeLoad = nil
                }
            }
            do {
                let fresh = try await model.load(screen, joining: joining)
                guard let self,
                      model.phase == .signedIn,
                      self.sessionGeneration == gen,
                      self.loadSequence == seq else {
                    return
                }
                self.apply(fresh)
                self.personalFailed = false
            } catch {
                guard let self,
                      model.phase == .signedIn,
                      self.sessionGeneration == gen,
                      self.loadSequence == seq else {
                    return
                }
                self.personalFailed = (self.homeMe == nil)
            }
            // Marks the initial /home/me attempt complete so Home/Spotlight settle out of
            // loading skeletons on failure; `hasPromptLibrary` stays false until `startedIds` lands.
            self?.loadedOnce = true
        }
        activeLoad = ActiveLoad(id: id, region: normalizedRegion, generation: gen, task: created)
        await awaitShared(created)
    }

    private func awaitShared(_ task: Task<Void, Never>) async {
        struct WaitState {
            var finished = false
            var continuation: CheckedContinuation<Void, Never>?
        }
        let state = Mutex(WaitState())
        let resume: @Sendable () -> Void = {
            let cont: CheckedContinuation<Void, Never>? = state.withLock { s in
                guard !s.finished else { return nil }
                s.finished = true
                let c = s.continuation
                s.continuation = nil
                return c
            }
            cont?.resume()
        }
        await withTaskCancellationHandler {
            await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
                let shouldResumeNow: Bool = state.withLock { s in
                    if s.finished || Task.isCancelled {
                        s.finished = true
                        return true
                    }
                    s.continuation = continuation
                    return false
                }
                if shouldResumeNow {
                    continuation.resume()
                    return
                }
                Task {
                    await task.value
                    resume()
                }
            }
        } onCancel: {
            resume()
        }
    }

    /// Reloads `/home/me` after a committed write, once the writes stop
    /// coming, in the region Home last loaded.
    private func scheduleReloadAfterWrite(model: AppModel) {
        pendingWriteReload?.cancel()
        let region = lastRegion ?? Locale.current.region?.identifier ?? "US"
        pendingWriteReload = Task { [weak self] in
            try? await Task.sleep(for: Self.writeReloadDelay)
            guard !Task.isCancelled, let self else { return }
            await self.load(model: model, region: region, force: true, joining: false)
        }
    }

    public func reset() {
        sessionGeneration &+= 1
        loadSequence &+= 1
        activeLoad?.task.cancel()
        activeLoad = nil
        pendingWriteReload?.cancel()
        pendingWriteReload = nil
        homeMe = nil
        loadedOnce = false
        personalFailed = false
        rollbackSnapshots.removeAll()
        watchlistIds = []
        watchedIds = []
        inProgressIds = []
        startedIds = []
        hiddenIds = []
        spotlightLines = [:]
        togglingWatchlist = []
        promptAnsweredIds = []
        slotHint = HomeSlotHint()
        HomeSlotHint.clear(from: defaults)
    }

    /// Applies viewer discovery filtering, Binge / ConnectedBy overrides, and
    /// signed-in Versus copy matching web (`rows.ts`). Sections emptied by
    /// filtering return empty items so callers hide the section cleanly.
    public func adapted(_ section: Home.Section, signedIn: Bool, me: HomeMe?) -> Home.Section {
        guard signedIn, let me else { return section }
        var copy = section
        let continueIds = Set(me.continueWatching?.items.map(\.seriesId) ?? [])
        let thisWeekIds = Set(me.thisWeek.map(\.seriesId))
        let aboveIds = continueIds.union(thisWeekIds)
        switch section.kind {
        case .topPicks, .hiddenGems:
            let excluded = watchedIds.union(watchlistIds).union(aboveIds)
            if !excluded.isEmpty {
                copy.items = section.items.filter { !excluded.contains($0.id) }
            }
        case .pickOne:
            if let personal = me.pickOne, !personal.isEmpty {
                let liveExcluded = watchedIds.union(inProgressIds)
                copy.items = liveExcluded.isEmpty
                    ? personal
                    : personal.filter { !liveExcluded.contains($0.id) }
            } else {
                let excluded = watchedIds.union(inProgressIds).union(aboveIds)
                if !excluded.isEmpty {
                    copy.items = section.items.filter { !excluded.contains($0.id) }
                }
            }
        case .feature:
            if var feature = section.feature, var binge = feature.binge {
                let excluded = watchedIds.union(watchlistIds).union(aboveIds)
                if !excluded.isEmpty {
                    binge.choices = binge.choices.filter { !excluded.contains($0.show.id) }
                }
                feature.binge = binge.choices.isEmpty ? nil : binge
                copy.feature = feature
            }
        case .toy:
            if var toy = section.toy {
                if var versus = toy.versus {
                    if let line = me.versusLine, !line.isEmpty {
                        versus.line = line
                    }
                    let excluded = hiddenIds.union(aboveIds)
                    if !excluded.isEmpty {
                        versus.pairs = versus.pairs.filter { !excluded.contains($0.left.id) && !excluded.contains($0.right.id) }
                    }
                    toy.versus = versus.pairs.isEmpty ? nil : versus
                    copy.toy = toy
                } else if var connectedBy = toy.connectedBy {
                    if let own = me.connectedBy {
                        toy.connectedBy = own.paths.isEmpty ? nil : own
                    } else {
                        let excluded = hiddenIds.union(aboveIds)
                        if !excluded.isEmpty {
                            connectedBy.paths = connectedBy.paths.filter { path in
                                guard let end = path.nodes.last, end.kind == .show else { return false }
                                return !excluded.contains(end.id)
                            }
                        }
                        toy.connectedBy = connectedBy.paths.isEmpty ? nil : connectedBy
                    }
                    copy.toy = toy
                }
            }
        default:
            break
        }
        return copy
    }

    /// Applies cross-screen series mutations optimistically on frame 0 (matching
    /// web's shared `useMarkingStore` + `liveContinue`), rolls back on failure,
    /// and reconciles with `/api/app/home/me` once committed.
    public func handleMutation(_ mutation: AppModel.SeriesMutation, model: AppModel) {
        guard model.phase == .signedIn else { return }
        switch mutation.stage {
        case .optimistic:
            rollbackSnapshots[mutation.id] = Snapshot(
                homeMe: homeMe,
                watchlistIds: watchlistIds,
                watchedIds: watchedIds,
                hiddenIds: hiddenIds,
                startedIds: startedIds,
                promptAnsweredIds: promptAnsweredIds
            )
            SeriesMutations.apply(
                mutation.command,
                seriesID: mutation.seriesID,
                to: &homeMe,
                watchedIds: &watchedIds,
                watchlistIds: &watchlistIds,
                hiddenIds: &hiddenIds
            )
            switch mutation.command {
            case .markScope, .markEpisodes, .markNext:
                startedIds.insert(mutation.seriesID)
            case let .prefs(patch):
                if patch.firstTrackingAnswered == true {
                    promptAnsweredIds.insert(mutation.seriesID)
                }
                if case .some("stop") = patch.paused {
                    startedIds.insert(mutation.seriesID)
                }
            case .unmarkScope, .unmarkEpisodes, .setInList:
                break
            }
        case let .committed(updatedMe):
            rollbackSnapshots.removeValue(forKey: mutation.id)
            recordSeriesMe(updatedMe, for: mutation.seriesID)
            if updatedMe.lists.watchlist {
                watchlistIds.insert(mutation.seriesID)
                hiddenIds.insert(mutation.seriesID)
            } else {
                watchlistIds.remove(mutation.seriesID)
                if !updatedMe.started && !updatedMe.remote.stop.latched && !updatedMe.allWatched {
                    hiddenIds.remove(mutation.seriesID)
                }
            }
            if updatedMe.allWatched {
                watchedIds.insert(mutation.seriesID)
                inProgressIds.remove(mutation.seriesID)
            } else if updatedMe.started && !updatedMe.remote.stop.latched && !updatedMe.remote.snooze.latched {
                inProgressIds.insert(mutation.seriesID)
                watchedIds.remove(mutation.seriesID)
            } else {
                inProgressIds.remove(mutation.seriesID)
                watchedIds.remove(mutation.seriesID)
            }
            scheduleReloadAfterWrite(model: model)
        case .reverted:
            if let prior = rollbackSnapshots.removeValue(forKey: mutation.id) {
                revert(mutation.seriesID, to: prior)
            }
        }
    }

    /// Puts back only this series as it was before its mutation: other series'
    /// optimistic or committed changes made since stay.
    private func revert(_ seriesID: Int, to prior: Snapshot) {
        func restore(_ ids: inout Set<Int>, from old: Set<Int>) {
            if old.contains(seriesID) {
                ids.insert(seriesID)
            } else {
                ids.remove(seriesID)
            }
        }
        restore(&watchlistIds, from: prior.watchlistIds)
        restore(&watchedIds, from: prior.watchedIds)
        restore(&hiddenIds, from: prior.hiddenIds)
        restore(&startedIds, from: prior.startedIds)
        restore(&promptAnsweredIds, from: prior.promptAnsweredIds)
        homeMe = Self.restoringContinueItem(of: seriesID, in: homeMe, from: prior.homeMe)
    }

    /// `current` with this series' Continue watching card as it was in
    /// `prior` (at its old place, or gone if it wasn't there).
    static func restoringContinueItem(of seriesID: Int, in current: HomeMe?, from prior: HomeMe?) -> HomeMe? {
        guard var me = current else { return prior }
        let oldItems = prior?.continueWatching?.items ?? []
        let oldIndex = oldItems.firstIndex { $0.seriesId == seriesID }
        var cw = me.continueWatching ?? HomeMe.ContinueWatching(count: 0, items: [])
        let removed = cw.items.count
        cw.items.removeAll { $0.seriesId == seriesID }
        cw.count = max(0, cw.count - (removed - cw.items.count))
        if let oldIndex {
            cw.items.insert(oldItems[oldIndex], at: min(oldIndex, cw.items.count))
            cw.count += 1
        }
        me.continueWatching = cw.items.isEmpty ? nil : cw
        return me
    }

    public func toggleWatchlist(seriesID: Int, model: AppModel, onError: (@MainActor () -> Void)? = nil) {
        guard model.phase == .signedIn, !togglingWatchlist.contains(seriesID) else { return }
        let next = !watchlistIds.contains(seriesID)
        togglingWatchlist.insert(seriesID)

        Task {
            defer { togglingWatchlist.remove(seriesID) }
            do {
                _ = try await model.applyMutation(
                    seriesID,
                    command: .setInList(list: .watchlist, value: next)
                )
            } catch {
                onError?()
            }
        }
    }

    private func apply(_ me: HomeMe, markLoaded: Bool = true) {
        homeMe = me
        if markLoaded {
            loadedOnce = true
        }
        personalFailed = false
        watchlistIds = me.watchlistSet
        watchedIds = me.watchedSet
        inProgressIds = me.inProgressSet
        startedIds = me.startedSet
        hiddenIds = me.hiddenSet
        spotlightLines = me.spotlightLines

        let topSlot: HomeSlotHint.TopSlot = if me.getStarted != nil {
            .getStarted
        } else if me.continueWatching != nil {
            .continueWatching
        } else {
            .none
        }
        let hasPromptLib = (me.startedIds != nil) || slotHint.hasPromptLibrary
        let suppressed = watchedIds.union(inProgressIds).union(startedIds).union(promptAnsweredIds).sorted()
        let nextHint = HomeSlotHint(
            topSlot: topSlot,
            // 4 stands for "4 and more" (the web's `data-home-week="4+"`): a
            // phone's ghost then holds the "N more" pill's place.
            thisWeekCount: min(me.thisWeek.count, 4),
            hasBecauseYouWatched: me.becauseYouWatched != nil,
            hasMoreGenre: me.moreGenre != nil,
            hasIfYouLiked: me.ifYouLiked != nil,
            trackedIds: me.hiddenIds,
            hasLibrary: true,
            promptAnsweredIds: promptAnsweredIds.sorted(),
            promptSuppressedIds: suppressed,
            hasPromptLibrary: hasPromptLib
        )
        if nextHint != slotHint {
            slotHint = nextHint
            nextHint.save(to: defaults)
        }
    }
}
