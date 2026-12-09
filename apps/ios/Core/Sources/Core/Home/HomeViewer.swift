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
    /// What a write's revert puts back: the viewer as it was before it.
    private struct Snapshot {
        var homeMe: HomeMe?
        var watchlistIds: Set<Int>
        var watchedIds: Set<Int>
        var hiddenIds: Set<Int>
        var startedIds: Set<Int>
        var promptAnsweredIds: Set<Int>

        /// This snapshot with `seriesID` (its memberships and its Continue
        /// card) as `other` had it, every other series as it is.
        func withSeries(_ seriesID: Int, from other: Snapshot) -> Snapshot {
            func restore(_ ids: Set<Int>, from old: Set<Int>) -> Set<Int> {
                var ids = ids
                if old.contains(seriesID) {
                    ids.insert(seriesID)
                } else {
                    ids.remove(seriesID)
                }
                return ids
            }
            var copy = self
            copy.watchlistIds = restore(watchlistIds, from: other.watchlistIds)
            copy.watchedIds = restore(watchedIds, from: other.watchedIds)
            copy.hiddenIds = restore(hiddenIds, from: other.hiddenIds)
            copy.startedIds = restore(startedIds, from: other.startedIds)
            copy.promptAnsweredIds = restore(promptAnsweredIds, from: other.promptAnsweredIds)
            copy.homeMe = HomeViewer.restoringContinueItem(of: seriesID, in: homeMe, from: other.homeMe)
            return copy
        }
    }

    /// A write still in flight: which series, in which order it started, and
    /// the viewer before it (what its revert puts back).
    private struct Pending {
        let order: UInt64
        let seriesID: Int
        var before: Snapshot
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
    /// A list press's value while its write is in flight (`ListPress`), so
    /// the control shows it even where no `SeriesMe` takes it optimistically.
    public private(set) var pendingLists: [ListKey: Bool] = [:]
    public private(set) var promptAnsweredIds: Set<Int> = []

    private struct ActiveLoad {
        let id: UUID
        let region: String
        let generation: UInt64
        let task: Task<Void, Never>
    }

    /// Writes in flight keyed by `SeriesMutation.id`, so overlapping writes
    /// never clobber each other's rollback.
    @ObservationIgnored private var pending: [UUID: Pending] = [:]
    @ObservationIgnored private var mutationOrder: UInt64 = 0
    /// Per series, the order of the latest write that committed: an older
    /// write's revert never undoes it.
    @ObservationIgnored private var committedOrder: [Int: UInt64] = [:]
    @ObservationIgnored private var sessionGeneration: UInt64 = 0
    @ObservationIgnored private var loadSequence: UInt64 = 0
    @ObservationIgnored private var activeLoad: ActiveLoad?
    @ObservationIgnored private var lastRegion: String?
    @ObservationIgnored private var pendingWriteReload: Task<Void, Never>?
    @ObservationIgnored private let defaults: UserDefaults

    /// How long a write's reload waits for the next write: marking a run of
    /// episodes reloads `/home/me` once, after the last. Profile pages wait
    /// as long.
    public static let writeReloadDelay: Duration = .milliseconds(300)
    @ObservationIgnored var writeReloadDelay: Duration = HomeViewer.writeReloadDelay

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let loaded = HomeSlotHint.load(from: defaults)
        self.slotHint = loaded
        self.promptAnsweredIds = Set(loaded.promptAnsweredIds)
    }

    /// Synchronously hydrates disk-cached `HomeMe` on launch when signed in so
    /// discovery filtering, Watched badges, Watchlist pills, and Spotlight
    /// lines are populated on frame 0 without shifting one frame later.
    public func hydrateCached(model: AppModel, region: String = Locale.appRegion) {
        guard model.phase == .signedIn, homeMe == nil else { return }
        let screen = Screen<HomeMe>.homeMe(region: region)
        if let cached = model.stored(screen) {
            apply(cached, markLoaded: false)
        }
    }

    /// Synchronously resolves cached `HomeMe` on frame 0 if present on disk,
    /// avoiding a 1-frame skeleton flash on warm launches.
    public func resolvedHomeMe(model: AppModel, region: String = Locale.appRegion) -> HomeMe? {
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

    public func load(model: AppModel, region: String = Locale.appRegion, force: Bool = false) async {
        await load(model: model, region: region, force: force, joining: true)
    }

    /// `joining: false` never shares a `/home/me` request already in flight,
    /// which may have left before a write landed.
    private func load(model: AppModel, region: String, force: Bool, joining: Bool) async {
        guard model.phase == .signedIn else {
            reset()
            return
        }
        let normalizedRegion = Locale.regionCode(region)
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
                self.receive(fresh)
            } catch {
                guard let self,
                      model.phase == .signedIn,
                      self.sessionGeneration == gen,
                      self.loadSequence == seq else {
                    return
                }
                self.personalFailed = (self.homeMe == nil)
                // Marks the initial /home/me attempt complete so Home/Spotlight settle out of
                // loading skeletons on failure; `hasPromptLibrary` stays false until `startedIds` lands.
                self.loadedOnce = true
            }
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

    /// Reloads `/home/me` after a write settled (committed or reverted, here
    /// or in a bulk action), once the writes stop coming, in the region Home
    /// last loaded.
    func scheduleReloadAfterWrite(model: AppModel) {
        guard model.phase == .signedIn else { return }
        pendingWriteReload?.cancel()
        let region = lastRegion ?? Locale.appRegion
        let delay = writeReloadDelay
        pendingWriteReload = Task { [weak self] in
            try? await Task.sleep(for: delay)
            guard !Task.isCancelled, let self else { return }
            await self.load(model: model, region: region, force: true, joining: false)
        }
    }

    /// The reload a settled write scheduled, finished (tests).
    func writeReloadFinished() async {
        await pendingWriteReload?.value
    }

    /// A fresh `/home/me`. While a write is in flight the answer may have
    /// left before it landed, and taking it would wipe the write's
    /// optimistic state: it's skipped, as the write's own settle reloads.
    /// Only a first answer is taken regardless, and the writes' rollbacks
    /// start from it.
    private func receive(_ fresh: HomeMe) {
        if pending.isEmpty {
            apply(fresh)
        } else if homeMe == nil {
            apply(fresh)
            let now = snapshot
            for id in pending.keys {
                pending[id]?.before = now
            }
        }
    }

    private var snapshot: Snapshot {
        Snapshot(
            homeMe: homeMe,
            watchlistIds: watchlistIds,
            watchedIds: watchedIds,
            hiddenIds: hiddenIds,
            startedIds: startedIds,
            promptAnsweredIds: promptAnsweredIds
        )
    }

    private func restore(_ snapshot: Snapshot) {
        homeMe = snapshot.homeMe
        watchlistIds = snapshot.watchlistIds
        watchedIds = snapshot.watchedIds
        hiddenIds = snapshot.hiddenIds
        startedIds = snapshot.startedIds
        promptAnsweredIds = snapshot.promptAnsweredIds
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
        pending.removeAll()
        committedOrder.removeAll()
        pendingLists = [:]
        watchlistIds = []
        watchedIds = []
        inProgressIds = []
        startedIds = []
        hiddenIds = []
        spotlightLines = [:]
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
    /// and reconciles with `/api/app/home/me` once settled.
    public func handleMutation(_ mutation: AppModel.SeriesMutation, model: AppModel) {
        guard model.phase == .signedIn else { return }
        let seriesID = mutation.seriesID
        switch mutation.stage {
        case .optimistic:
            mutationOrder &+= 1
            pending[mutation.id] = Pending(order: mutationOrder, seriesID: seriesID, before: snapshot)
            applyOptimistic(mutation.command, seriesID: seriesID)
        case let .committed(updatedMe):
            let settled = pending.removeValue(forKey: mutation.id)
            if let settled {
                committedOrder[seriesID] = max(committedOrder[seriesID] ?? 0, settled.order)
            }
            // A later write to this series is still in flight: its optimistic
            // state is newer than this answer, and its own settle reloads.
            if settled.map({ laterPending(for: seriesID, after: $0.order) == nil }) ?? true {
                take(updatedMe, for: seriesID)
            }
            scheduleReloadAfterWrite(model: model)
        case .reverted:
            if let failed = pending.removeValue(forKey: mutation.id) {
                if let next = laterPending(for: seriesID, after: failed.order) {
                    // The later write's rollback was taken on top of this
                    // one: it puts back what was there before both.
                    if var later = pending[next] {
                        later.before = later.before.withSeries(seriesID, from: failed.before)
                        pending[next] = later
                    }
                } else if (committedOrder[seriesID] ?? 0) < failed.order {
                    // Only this series, as it was: other series' changes since stay.
                    restore(snapshot.withSeries(seriesID, from: failed.before))
                }
            }
            scheduleReloadAfterWrite(model: model)
        }
    }

    /// The first write to `seriesID` started after `order` and still in flight.
    private func laterPending(for seriesID: Int, after order: UInt64) -> UUID? {
        pending
            .filter { $0.value.seriesID == seriesID && $0.value.order > order }
            .min { $0.value.order < $1.value.order }?
            .key
    }

    private func applyOptimistic(_ command: SeriesMarkCommand, seriesID: Int) {
        SeriesMutations.apply(
            command,
            seriesID: seriesID,
            to: &homeMe,
            watchedIds: &watchedIds,
            watchlistIds: &watchlistIds,
            hiddenIds: &hiddenIds
        )
        switch command {
        case .markScope, .markEpisodes, .markNext:
            startedIds.insert(seriesID)
        case let .prefs(patch):
            if patch.firstTrackingAnswered == true {
                promptAnsweredIds.insert(seriesID)
            }
            if case .some("stop") = patch.paused {
                startedIds.insert(seriesID)
            }
        case .unmarkScope, .unmarkEpisodes, .setInList:
            break
        }
    }

    /// A committed write's answer for its series.
    private func take(_ updatedMe: SeriesMe, for seriesID: Int) {
        recordSeriesMe(updatedMe, for: seriesID)
        if updatedMe.lists.watchlist {
            watchlistIds.insert(seriesID)
            hiddenIds.insert(seriesID)
        } else {
            watchlistIds.remove(seriesID)
            if !updatedMe.started && !updatedMe.remote.stop.latched && !updatedMe.allWatched {
                hiddenIds.remove(seriesID)
            }
        }
        if updatedMe.allWatched {
            watchedIds.insert(seriesID)
            inProgressIds.remove(seriesID)
        } else if updatedMe.started && !updatedMe.remote.stop.latched && !updatedMe.remote.snooze.latched {
            inProgressIds.insert(seriesID)
            watchedIds.remove(seriesID)
        } else {
            inProgressIds.remove(seriesID)
            watchedIds.remove(seriesID)
        }
    }

    /// `current` with this series' Continue watching card as it was in
    /// `prior` (at its old place, or gone if it wasn't there).
    nonisolated static func restoringContinueItem(of seriesID: Int, in current: HomeMe?, from prior: HomeMe?) -> HomeMe? {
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

    func listValue(_ key: ListKey) -> Bool? {
        pendingLists[key]
    }

    func beginListWrite(_ key: ListKey, value: Bool) {
        pendingLists[key] = value
    }

    func endListWrite(_ key: ListKey) {
        pendingLists[key] = nil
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
