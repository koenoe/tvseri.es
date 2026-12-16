import Foundation
import Observation
import Synchronization

/// Holds the signed-in viewer's personal Home overlay (`/api/app/home/me`),
/// live optimistic watchlist toggles, watched IDs (for Watched poster badges),
/// tracked IDs (the library hint), personalised Spotlight lines, and the
/// persisted pre-paint `HomeSlotHint` so nothing shifts when `/home/me` lands.
@MainActor
@Observable
public final class HomeViewer {
    /// `/home/me` as it answered; `homeMe` draws the store's writes on it.
    public private(set) var answer: HomeMe?
    public private(set) var loadedOnce = false
    public private(set) var personalFailed = false
    public private(set) var slotHint: HomeSlotHint
    /// The lanes' sets as `/home/me` answered them; the public ones draw
    /// the store's newer shelves on them. Five properties, not one `Sets`:
    /// observation then tells a set's readers only of a change to that set.
    private(set) var baseWatchlist: Set<Int> = []
    private(set) var baseWatched: Set<Int> = []
    private(set) var baseInProgress: Set<Int> = []
    private(set) var baseStarted: Set<Int> = []
    private(set) var baseHidden: Set<Int> = []
    public private(set) var spotlightLines: [String: String] = [:]
    public private(set) var promptAnsweredIds: Set<Int> = []
    /// The viewer's series: their writes move them between lanes.
    @ObservationIgnored weak var store: SeriesStore?

    private struct ActiveLoad {
        let id: UUID
        let region: String
        let generation: UInt64
        let task: Task<Void, Never>
    }

    @ObservationIgnored private var sessionGeneration: UInt64 = 0
    @ObservationIgnored private var loadSequence: UInt64 = 0
    @ObservationIgnored private var activeLoad: ActiveLoad?
    @ObservationIgnored private var lastRegion: String?
    @ObservationIgnored private var pendingWriteReload: Task<Void, Never>?
    @ObservationIgnored private let defaults: UserDefaults
    /// When the server last answered, for which region and session: a load
    /// within `freshness` of it keeps what Home has (`load`).
    @ObservationIgnored private var answered: (at: ContinuousClock.Instant, region: String, generation: UInt64)?

    /// How long an answer stands for Home's own reloads (a pop back to Home,
    /// a return to the app). The store draws every write on it meanwhile,
    /// and a write that needs the lanes read again forces it
    /// (`scheduleReloadAfterWrite`).
    public static let freshness: Duration = .seconds(120)
    @ObservationIgnored var freshness: Duration = HomeViewer.freshness
    @ObservationIgnored var now: () -> ContinuousClock.Instant = { ContinuousClock.now }

    /// How long a bulk write's reload waits for the next one, so a run of
    /// them reloads `/home/me` once.
    public static let writeReloadDelay: Duration = .milliseconds(300)
    @ObservationIgnored var writeReloadDelay: Duration = HomeViewer.writeReloadDelay

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let loaded = HomeSlotHint.load(from: defaults)
        self.slotHint = loaded
        self.promptAnsweredIds = Set(loaded.promptAnsweredIds)
    }

    /// Synchronously hydrates disk-cached `HomeMe` on launch when signed in so
    /// the viewer's sections, Watched badges, Watchlist pills, and Spotlight
    /// lines are populated on frame 0 without shifting one frame later.
    public func hydrateCached(model: AppModel, region: String = Locale.appRegion) {
        guard model.phase == .signedIn, answer == nil else { return }
        let screen = Screen<HomeMe>.homeMe(region: region)
        if let cached = model.stored(screen) {
            apply(cached, markLoaded: false)
        }
    }

    /// The member's Home overlay for a body: the answer, else the kept copy
    /// in memory (`hydrateCached` read it before the first frame).
    public func resolvedHomeMe(model: AppModel, region: String = Locale.appRegion) -> HomeMe? {
        if answer != nil { return homeMe }
        guard model.phase == .signedIn else { return nil }
        return model.cached(Screen<HomeMe>.homeMe(region: region))
    }

    /// True once the member's library hint is known for this account.
    public var hasLibraryHint: Bool {
        loadedOnce || answer != nil || slotHint.hasLibrary || !hiddenIds.isEmpty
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
        (answer?.startedIds != nil) || slotHint.hasPromptLibrary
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
    /// Runs on every series answer and mark, so it writes only what changed:
    /// observation tells readers of every write (an `insert` of a present id
    /// too), equal or not.
    public func recordSeriesMe(_ me: SeriesMe, for seriesID: Int) {
        var changed = false
        if !me.askFirstTracking {
            if !promptAnsweredIds.contains(seriesID) {
                promptAnsweredIds.insert(seriesID)
                changed = true
            }
            if me.started || me.allWatched || me.remote.stop.latched, !baseStarted.contains(seriesID) {
                baseStarted.insert(seriesID)
                changed = true
            }
            if !slotHint.promptSuppressedIds.contains(seriesID) {
                slotHint.promptSuppressedIds = (slotHint.promptSuppressedIds + [seriesID]).sorted()
                changed = true
            }
        } else {
            if promptAnsweredIds.contains(seriesID) {
                promptAnsweredIds.remove(seriesID)
                changed = true
            }
            if baseStarted.contains(seriesID) {
                baseStarted.remove(seriesID)
                changed = true
            }
            if slotHint.promptSuppressedIds.contains(seriesID) {
                slotHint.promptSuppressedIds.removeAll { $0 == seriesID }
                changed = true
            }
        }
        if syncAnsweredHint() || changed {
            slotHint.save(to: defaults)
        }
    }

    /// Records that a signed-in member answered or no longer needs `SeenBeforePrompt` for `seriesID`.
    public func markPromptAnswered(_ seriesID: Int) {
        var changed = false
        if !promptAnsweredIds.contains(seriesID) {
            promptAnsweredIds.insert(seriesID)
            changed = true
        }
        if !slotHint.promptSuppressedIds.contains(seriesID) {
            slotHint.promptSuppressedIds = (slotHint.promptSuppressedIds + [seriesID]).sorted()
            changed = true
        }
        if syncAnsweredHint() || changed {
            slotHint.save(to: defaults)
        }
    }

    /// The hint's answered ids follow `promptAnsweredIds`; true when they moved.
    private func syncAnsweredHint() -> Bool {
        let sorted = promptAnsweredIds.sorted()
        guard slotHint.promptAnsweredIds != sorted else { return false }
        slotHint.promptAnsweredIds = sorted
        return true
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
        if answer == nil, let cached = model.stored(screen) {
            apply(cached, markLoaded: false)
        }
        let gen = sessionGeneration
        // Within `freshness` of the last answer Home keeps it: never apply a
        // kept copy again, whose read predates placements the store draws.
        if !force, let answered, answered.region == normalizedRegion, answered.generation == gen,
           answered.at.duration(to: now()) < freshness {
            return
        }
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
        let since = store?.now ?? 0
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
                self.apply(fresh, since: since)
                self.answered = (self.now(), normalizedRegion, gen)
            } catch {
                guard let self,
                      model.phase == .signedIn,
                      self.sessionGeneration == gen,
                      self.loadSequence == seq else {
                    return
                }
                self.update(\.personalFailed, to: self.answer == nil)
                // Marks the initial /home/me attempt complete so Home/Spotlight settle out of
                // loading skeletons on failure; `hasPromptLibrary` stays false until `startedIds` lands.
                self.update(\.loadedOnce, to: true)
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

    /// Reloads `/home/me` after a bulk write, or a mark that brought a
    /// series into Continue watching (its card's art is Home's to answer),
    /// once the writes stop coming, in the region Home last loaded.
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

    /// A write's answer: a series one of the viewer's planned rows draws
    /// needs them read again, as the server leaves out what they finished,
    /// watchlisted or started and refills the row; a series now with an Up
    /// next that Continue watching doesn't show (and has room to) needs the
    /// lane read again. Every other move is drawn from the store.
    func noteAnswer(_ answer: SeriesMarkResult, series id: Int, model: AppModel) {
        if plannedRowsDraw(id) {
            scheduleReloadAfterWrite(model: model)
            return
        }
        guard answer.placement?.series.upNext != nil, answer.placement?.series.stopped == false else { return }
        let lane = self.answer?.continueWatching
        let shown = lane?.items.contains { $0.seriesId == id } ?? false
        let hasRoom = lane.map { $0.items.count >= $0.count } ?? true
        if !shown, hasRoom { scheduleReloadAfterWrite(model: model) }
    }

    /// The rows the viewer's plan filters by their library.
    private func plannedRowsDraw(_ id: Int) -> Bool {
        let planned: Set<Home.Kind> = [.topPicks, .pickOne, .hiddenGems]
        return answer?.sections?.contains { section in
            planned.contains(section.kind) && section.items.contains { $0.id == id }
        } ?? false
    }

    /// The reload a settled write scheduled, finished (tests).
    func writeReloadFinished() async {
        await pendingWriteReload?.value
    }

    /// Hides Finish setting up immediately after dismissal and clears its
    /// launch hint so Home never flashes a setup ghost on next launch.
    public func clearSetup() {
        answered = nil
        if var current = answer, current.setup != nil {
            current.setup = nil
            update(\.answer, to: current)
        }
        if slotHint.hasSetup || slotHint.setupNext != nil {
            slotHint.hasSetup = false
            slotHint.setupNext = nil
            slotHint.save(to: defaults)
        }
    }

    public func reset() {
        sessionGeneration &+= 1
        loadSequence &+= 1
        activeLoad?.task.cancel()
        activeLoad = nil
        pendingWriteReload?.cancel()
        pendingWriteReload = nil
        answered = nil
        answer = nil
        loadedOnce = false
        personalFailed = false
        baseWatchlist = []
        baseWatched = []
        baseInProgress = []
        baseStarted = []
        baseHidden = []
        spotlightLines = [:]
        promptAnsweredIds = []
        slotHint = HomeSlotHint()
        HomeSlotHint.clear(from: defaults)
    }

    /// Takes an answer, read when the store's clock said `since` (the
    /// device's copy: before any write of this launch). Every launch, return
    /// to the app and reload runs it, mostly with what Home already has, so
    /// it assigns only what changed (`update`).
    func apply(_ me: HomeMe, markLoaded: Bool = true, since: UInt64 = 0) {
        update(\.answer, to: me)
        if let store {
            // Placements made before this read are in it.
            store.lanesAnswered(at: since)
            for card in me.continueWatching?.items ?? [] {
                store.entry(card.seriesId).continueCard = card
            }
        }
        if markLoaded {
            update(\.loadedOnce, to: true)
        }
        update(\.personalFailed, to: false)
        update(\.baseWatchlist, to: me.watchlistSet)
        update(\.baseWatched, to: me.watchedSet)
        update(\.baseInProgress, to: me.inProgressSet)
        update(\.baseStarted, to: me.startedSet)
        update(\.baseHidden, to: me.hiddenSet)
        update(\.spotlightLines, to: me.spotlightLines)

        // A row whose read failed keeps the shape the device last saw: its
        // failed card holds that space, and the next launch's ghost too.
        let topSlot: HomeSlotHint.TopSlot = if me.continueWatchingFailed {
            slotHint.topSlot
        } else if me.continueWatching != nil {
            .continueWatching
        } else {
            .none
        }
        let hasPromptLib = (me.startedIds != nil) || slotHint.hasPromptLibrary
        let suppressed = baseWatched.union(baseInProgress).union(baseStarted).union(promptAnsweredIds).sorted()
        let nextHint = HomeSlotHint(
            topSlot: topSlot,
            hasSetup: me.setup != nil,
            setupNext: me.setup?.next,
            continueCount: me.continueWatchingFailed ? slotHint.continueCount : min(me.continueWatching?.items.count ?? 0, 4),
            hasSyncNote: me.syncNote != nil,
            // 4 stands for "4 and more" (the web's `data-home-week="4+"`): a
            // phone's ghost then holds the "N more" pill's place.
            thisWeekCount: me.thisWeekFailed ? slotHint.thisWeekCount : min(me.thisWeek.count, 4),
            thisWeekHead: me.thisWeekHead ?? slotHint.thisWeekHead,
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

    /// Assigns only a different value: observation tells readers of every
    /// assignment, an equal one too.
    private func update<Value: Equatable>(_ property: ReferenceWritableKeyPath<HomeViewer, Value>, to value: Value) {
        if self[keyPath: property] != value {
            self[keyPath: property] = value
        }
    }
}
