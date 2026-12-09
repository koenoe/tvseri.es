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
    /// `/home/me` as it answered; `homeMe` draws the store's writes on it.
    public private(set) var answer: HomeMe?
    public private(set) var loadedOnce = false
    public private(set) var personalFailed = false
    public private(set) var slotHint: HomeSlotHint
    /// The lanes' sets as `/home/me` answered them; the public ones draw
    /// the store's newer shelves on them.
    private var base = Sets()
    public private(set) var spotlightLines: [String: String] = [:]
    public private(set) var promptAnsweredIds: Set<Int> = []
    /// The store's clock when the answer's read started: a series the store
    /// placed later moves lanes from the store, not from the answer.
    private var answeredSince: UInt64 = 0
    /// The viewer's series: their writes move them between lanes.
    @ObservationIgnored weak var store: SeriesStore?

    private struct Sets: Equatable {
        var watchlist: Set<Int> = []
        var watched: Set<Int> = []
        var inProgress: Set<Int> = []
        var started: Set<Int> = []
        var hidden: Set<Int> = []
    }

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

    // MARK: The lanes, with the store's writes

    /// `/home/me` with the store's writes drawn: a Continue watching card
    /// follows its series' Up next and pending marks, and leaves the lane
    /// when they take it out.
    public var homeMe: HomeMe? {
        guard var me = answer, let store, let lane = me.continueWatching else { return answer }
        var items: [HomeMe.ContinueItem] = []
        for card in lane.items {
            if let drawn = Self.continueCard(card, entry: store.entry(card.seriesId), since: answeredSince) {
                items.append(drawn)
            }
        }
        guard items != lane.items else { return answer }
        me.continueWatching = items.isEmpty
            ? nil
            : HomeMe.ContinueWatching(count: max(0, lane.count - (lane.items.count - items.count)), items: items)
        return me
    }

    /// One card as the store draws it: placed by the server's Up next when
    /// that is newer than the answer, then the pending writes.
    static func continueCard(_ card: HomeMe.ContinueItem, entry: SeriesEntry?, since: UInt64) -> HomeMe.ContinueItem? {
        guard let entry else { return card }
        var drawn: HomeMe.ContinueItem? = card
        if entry.placedAt > since {
            switch entry.upNext {
            case .unknown: break
            case .none: drawn = nil
            case let .item(upNext): drawn = SeriesMutations.placing(upNext, on: card)
            }
        }
        for command in entry.pendingCommands {
            drawn = drawn.flatMap { SeriesMutations.applying(command, to: $0) }
        }
        return drawn
    }

    public var watchlistIds: Set<Int> { drawn(base.watchlist) { $0.watchlist } }
    /// Watched: the shelves, plus a Continue card a pending mark finishes
    /// (its last episode, nothing more aired), before any answer says so.
    public var watchedIds: Set<Int> {
        var ids = drawn(base.watched) { $0.finished }
        guard let store else { return ids }
        for card in answer?.continueWatching?.items ?? [] where !card.hasMoreAiredSeasons {
            let entry = store.entry(card.seriesId)
            guard entry.pendingCommands.contains(where: \.marksWatched),
                  entry.library?.finished != false,
                  Self.continueCard(card, entry: entry, since: answeredSince) == nil else { continue }
            ids.insert(card.seriesId)
        }
        return ids
    }
    public var inProgressIds: Set<Int> { drawn(base.inProgress) { $0.watching } }
    public var startedIds: Set<Int> { drawn(base.started) { $0.started } }
    public var hiddenIds: Set<Int> { drawn(base.hidden) { $0.tracked } }

    /// `ids` with each series the store placed since the answer in or out,
    /// by the shelf `shelf` reads (nil: unknown, the answer's stands).
    private func drawn(_ ids: Set<Int>, _ shelf: (LibraryPatch) -> Bool?) -> Set<Int> {
        guard let store else { return ids }
        var drawn = ids
        for id in store.placed {
            guard let library = store.library(of: id, since: answeredSince), let on = shelf(library) else { continue }
            if on { drawn.insert(id) } else { drawn.remove(id) }
        }
        return drawn
    }

    /// Synchronously hydrates disk-cached `HomeMe` on launch when signed in so
    /// discovery filtering, Watched badges, Watchlist pills, and Spotlight
    /// lines are populated on frame 0 without shifting one frame later.
    public func hydrateCached(model: AppModel, region: String = Locale.appRegion) {
        guard model.phase == .signedIn, answer == nil else { return }
        let screen = Screen<HomeMe>.homeMe(region: region)
        if let cached = model.stored(screen) {
            apply(cached, markLoaded: false)
        }
    }

    /// Synchronously resolves cached `HomeMe` on frame 0 if present on disk,
    /// avoiding a 1-frame skeleton flash on warm launches.
    public func resolvedHomeMe(model: AppModel, region: String = Locale.appRegion) -> HomeMe? {
        if answer != nil { return homeMe }
        guard model.phase == .signedIn else { return nil }
        return model.stored(Screen<HomeMe>.homeMe(region: region))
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
    public func recordSeriesMe(_ me: SeriesMe, for seriesID: Int) {
        let wasAnswered = promptAnsweredIds
        let wasStarted = base.started
        var hintChanged = false

        if !me.askFirstTracking {
            promptAnsweredIds.insert(seriesID)
            if me.started || me.allWatched || me.remote.stop.latched {
                base.started.insert(seriesID)
            }
            var suppressed = Set(slotHint.promptSuppressedIds)
            if suppressed.insert(seriesID).inserted {
                slotHint.promptSuppressedIds = suppressed.sorted()
                hintChanged = true
            }
        } else {
            promptAnsweredIds.remove(seriesID)
            base.started.remove(seriesID)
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
        if hintChanged || promptAnsweredIds != wasAnswered || base.started != wasStarted {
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
        if answer == nil, let cached = model.stored(screen) {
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
            } catch {
                guard let self,
                      model.phase == .signedIn,
                      self.sessionGeneration == gen,
                      self.loadSequence == seq else {
                    return
                }
                self.personalFailed = (self.answer == nil)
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

    /// A write's answer: a series now with an Up next that Continue watching
    /// doesn't show (and has room to) needs the lane read again; every
    /// other move is drawn from the store.
    func noteAnswer(_ answer: SeriesMarkResult, series id: Int, model: AppModel) {
        guard answer.placement?.series.upNext != nil, answer.placement?.series.stopped == false else { return }
        let lane = self.answer?.continueWatching
        let shown = lane?.items.contains { $0.seriesId == id } ?? false
        let hasRoom = lane.map { $0.items.count >= $0.count } ?? true
        if !shown, hasRoom { scheduleReloadAfterWrite(model: model) }
    }

    /// The reload a settled write scheduled, finished (tests).
    func writeReloadFinished() async {
        await pendingWriteReload?.value
    }

    public func reset() {
        sessionGeneration &+= 1
        loadSequence &+= 1
        activeLoad?.task.cancel()
        activeLoad = nil
        pendingWriteReload?.cancel()
        pendingWriteReload = nil
        answer = nil
        loadedOnce = false
        personalFailed = false
        base = Sets()
        answeredSince = 0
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

    /// Takes an answer, read when the store's clock said `since` (the
    /// device's copy: before any write of this launch).
    func apply(_ me: HomeMe, markLoaded: Bool = true, since: UInt64 = 0) {
        answer = me
        answeredSince = since
        if markLoaded {
            loadedOnce = true
        }
        personalFailed = false
        let sets = Sets(
            watchlist: me.watchlistSet,
            watched: me.watchedSet,
            inProgress: me.inProgressSet,
            started: me.startedSet,
            hidden: me.hiddenSet
        )
        if sets != base { base = sets }
        spotlightLines = me.spotlightLines

        let topSlot: HomeSlotHint.TopSlot = if me.getStarted != nil {
            .getStarted
        } else if me.continueWatching != nil {
            .continueWatching
        } else {
            .none
        }
        let hasPromptLib = (me.startedIds != nil) || slotHint.hasPromptLibrary
        let suppressed = base.watched.union(base.inProgress).union(base.started).union(promptAnsweredIds).sorted()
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
