import Foundation
import Observation

/// One series page: the series, the member's state (`me`: progress, lists,
/// Next up, Your circle, Remote keys) and the season its wall shows, each
/// painted from the device first and then revalidated. Signed out it never
/// asks for the viewer's parts; with a session it loads `/me` and the member's
/// season in lockstep and reconciles live after every mark.
@MainActor
@Observable
public final class SeriesPage {
    /// Why the page has nothing to draw.
    public enum Failure: Sendable, Equatable {
        /// No such series (or an adult one).
        case notFound
        /// No answer now; Try again.
        case unavailable
    }

    public let id: Int
    /// The device's region, for the content rating and streaming service.
    public let region: String
    public private(set) var series: Series?
    /// The signed-in member's state for this series; nil signed out or before first load.
    public private(set) var me: SeriesMe?
    /// True when signed in and `/me` failed to load with no cached snapshot.
    public private(set) var meFailed = false
    /// Full watch history across regular seasons, loaded on demand for Watch History / "I'm up to…".
    public private(set) var history: SeriesHistory?
    /// True once the server answered `history` on this visit (writes since
    /// drawn on it); false while it is the device's copy from before.
    public private(set) var historyIsFresh = false
    /// Episodes a press is writing now: a second press on any of them waits
    /// its turn instead of racing the first (`run(_:)`).
    public private(set) var savingEpisodes: Set<Episode.Ref> = []
    /// True while a whole-series or whole-season press writes: the next one
    /// waits for it, as its plan depends on what this one leaves.
    public private(set) var busyScope = false
    /// Bumped whenever a mark changes server state so open Episode sheets can revalidate.
    public private(set) var revision = 0
    public private(set) var failure: Failure?
    public private(set) var selectedSeason: Int?
    public private(set) var seasons: [Int: Season] = [:]
    /// Seasons whose read failed with nothing kept.
    public private(set) var failedSeasons: Set<Int> = []

    @ObservationIgnored private let model: AppModel
    /// Seasons answered by the server on this visit.
    @ObservationIgnored private var fresh: Set<Int> = []
    /// True once the member explicitly picks a season from the menu; until then
    /// the page tracks `me.season` (the active UP NEXT season).
    @ObservationIgnored private var userPickedSeason = false
    /// The writes the page draws that haven't answered yet, in the order
    /// made (its own and other surfaces'), each with the page as it was
    /// before it: a failed one is taken out and the ones after it drawn again.
    @ObservationIgnored private var pendingWrites: [PendingWrite] = []
    /// Every write this page made: the model's events for them reach the page
    /// again (through the screen's `lastMutation` observer, after the write
    /// may have settled here) and are ignored, whenever they arrive.
    @ObservationIgnored private var ownMutationIDs: Set<UUID> = []
    /// A server answer that came while later writes were pending: the last
    /// of them to settle reloads the page from it.
    @ObservationIgnored private var deferredAnswer: SeriesMe?
    /// Bumped by every write the page draws or settles, so a history read
    /// that started before it never replaces what the write drew.
    @ObservationIgnored private var historyGeneration: UInt64 = 0
    /// Test hook: the reload after another surface's write settled, so a
    /// test can await it. Nothing in the app reads it.
    @ObservationIgnored var externalRefresh: Task<Void, Never>?

    public init(id: Int, region: String, model: AppModel) {
        self.id = id
        self.region = region
        self.model = model
        series = model.stored(.series(id, region: region))
        if model.phase == .signedIn {
            me = model.liveSeriesMe[id] ?? model.stored(.seriesMe(id, region: region))
        }
        if let series {
            let initial = me?.season ?? series.firstSeason
            if let initial {
                selectedSeason = initial
                seasons[initial] = model.stored(Self.season(initial, of: id, model: model))
            }
        }
    }

    /// A member's season carries their marks; a visitor's is everyone's.
    private static func season(_ number: Int, of series: Int, model: AppModel) -> Screen<Season> {
        model.phase == .signedIn ? .memberSeason(number, of: series) : .season(number, of: series)
    }

    /// The selected season's answer.
    public var season: Season? {
        selectedSeason.flatMap { seasons[$0] }
    }

    /// Loads the series (and `/me` in parallel when signed in), then the season the wall opens on.
    public func load() async {
        let signedIn = model.phase == .signedIn
        if !signedIn {
            me = nil
            meFailed = false
            history = nil
            historyIsFresh = false
        }

        async let seriesTask: Result<Series, LoadError> = loadSeriesResult()
        async let meTask: Result<SeriesMe, LoadError>? = loadMeIfSignedIn(signedIn)

        let seriesResult = await seriesTask
        let meResult = await meTask

        switch seriesResult {
        case let .success(loaded):
            series = loaded
            failure = nil
        case let .failure(error):
            if series == nil || error == .api(.notFound) {
                series = nil
                failure = error == .api(.notFound) ? .notFound : .unavailable
                return
            }
        }

        let stillSignedIn = model.phase == .signedIn
        if !stillSignedIn {
            me = nil
            meFailed = false
            history = nil
            historyIsFresh = false
        }

        if stillSignedIn, let meResult {
            switch meResult {
            case let .success(loadedMe):
                me = loadedMe
                meFailed = false
                model.recordSeriesMe(loadedMe, for: id)
            case .failure:
                meFailed = (me == nil)
            }
        }

        guard let series else { return }
        let number = userPickedSeason
            ? (selectedSeason ?? me?.season ?? series.firstSeason)
            : (me?.season ?? selectedSeason ?? series.firstSeason)
        guard let number else { return }
        async let historyLoad: Void = loadMembersHistory()
        await select(season: number, revalidate: true)
        await historyLoad
    }

    /// Reloads `/me` and the current season when the user signs in or signs out mid-visit.
    public func reloadForPhaseChange() async {
        fresh.removeAll()
        history = nil
        historyIsFresh = false
        // The model drops a session's writes with it: none of them settles here.
        pendingWrites.removeAll()
        deferredAnswer = nil
        if model.phase == .signedIn {
            me = model.liveSeriesMe[id] ?? model.stored(.seriesMe(id, region: region))
            meFailed = false
            do {
                let loaded = try await model.load(.seriesMe(id, region: region))
                guard model.phase == .signedIn else { return }
                me = loaded
                meFailed = false
                model.recordSeriesMe(loaded, for: id)
                if !userPickedSeason || selectedSeason == nil {
                    selectedSeason = loaded.season
                }
            } catch {
                guard model.phase == .signedIn else { return }
                meFailed = (me == nil)
            }
        } else {
            me = nil
            meFailed = false
        }
        async let historyLoad: Void = loadMembersHistory()
        if let number = selectedSeason ?? series?.firstSeason {
            await select(season: number, revalidate: true)
        }
        await historyLoad
    }

    /// Shows a season, loading it the first time.
    public func select(season number: Int) async {
        userPickedSeason = true
        await select(season: number, revalidate: false)
    }

    /// Sends a marking/list/pref mutation optimistically so chips, hero circles,
    /// eye pills, and progress update on frame 0, then reconciles with the
    /// server response (or takes back only its own change on failure). The
    /// model sends the series' writes one at a time, in order.
    @discardableResult
    public func apply(_ command: SeriesMarkCommand) async throws(LoadError) -> SeriesMe {
        let previousRecommended = me?.season
        let newWatchedCount = newlyWatchedCount(for: command, seasons: seasons, history: history)
        let mutationID = UUID()
        ownMutationIDs.insert(mutationID)
        begin(PendingWrite(id: mutationID, command: command, newWatchedCount: newWatchedCount, prior: shown))
        do {
            let updated = try await model.applyMutation(
                id,
                region: region,
                mutationID: mutationID,
                newWatchedCount: newWatchedCount,
                command: command
            )
            if settle(mutationID, answer: updated) {
                await refresh(after: updated, previousRecommended: previousRecommended)
            }
            return updated
        } catch {
            if settle(mutationID, answer: nil), let answer = takeDeferredAnswer() {
                await refresh(after: answer, previousRecommended: previousRecommended)
            }
            throw error
        }
    }

    /// Runs `commands` in order. A failure after an earlier one saved says
    /// so (`savedSome`), so the toast can tell a partial save from none.
    @discardableResult
    public func applyAll(_ commands: [SeriesMarkCommand]) async throws(MarkingFailure) -> SeriesMe? {
        var latest: SeriesMe?
        for command in commands {
            do {
                latest = try await apply(command)
            } catch {
                throw MarkingFailure(error: error, savedSome: latest != nil)
            }
        }
        return latest
    }

    /// Nothing writes against a guessed state (the web's `refuseUnavailable`).
    public var canWrite: Bool { !meFailed }

    /// True while another press writes any of `plan`'s episodes, or, for a
    /// whole-series or season press, while another one runs.
    public func isSaving(_ plan: MarkPlan) -> Bool {
        !savingEpisodes.isDisjoint(with: plan.refs) || (plan.isScope && busyScope)
    }

    /// Runs a press's writes. Returns false, writing nothing, while another
    /// press is still writing any of its episodes (a double tap).
    @discardableResult
    public func run(_ plan: MarkPlan) async throws(MarkingFailure) -> Bool {
        guard !isSaving(plan) else { return false }
        savingEpisodes.formUnion(plan.refs)
        if plan.isScope { busyScope = true }
        defer {
            savingEpisodes.subtract(plan.refs)
            if plan.isScope { busyScope = false }
        }
        try await applyAll(plan.commands)
        return true
    }

    /// Reloads the history the page holds, past any read already in flight
    /// (which may predate the write). A failed reload keeps the one shown:
    /// wiping it would empty an open Watch history.
    func reloadShownHistory() async {
        guard history != nil, model.phase == .signedIn else { return }
        let generation = historyGeneration
        guard let reloaded = try? await model.load(.seriesHistory(id), joining: false),
              model.phase == .signedIn, generation == historyGeneration else { return }
        history = reloaded
        historyIsFresh = true
    }

    private func newlyWatchedCount(
        for command: SeriesMarkCommand,
        seasons: [Int: Season],
        history: SeriesHistory?
    ) -> Int? {
        guard case let .markEpisodes(items) = command else { return nil }
        return items.reduce(into: 0) { count, item in
            let ref = Episode.Ref(seasonNumber: item.seasonNumber, episodeNumber: item.episodeNumber)
            let alreadyWatched: Bool = if let season = seasons[ref.seasonNumber],
                                          let tile = season.episode(numbered: ref.episodeNumber) {
                tile.mark.isWatched
            } else if let histSeason = history?.seasons.first(where: { $0.seasonNumber == ref.seasonNumber }),
                      let histEp = histSeason.episodes.first(where: { $0.episodeNumber == ref.episodeNumber }) {
                histEp.isWatched
            } else {
                false
            }
            if !alreadyWatched {
                count += 1
            }
        }
    }

    /// Keeps this `SeriesPage` in instant lockstep when the same series is
    /// mutated from another surface (Home Continue Watching Remote, context
    /// menu, Watchlist capsule, etc.).
    public func syncExternalMutation(_ mutation: AppModel.SeriesMutation) {
        guard mutation.seriesID == id, !ownMutationIDs.contains(mutation.id) else { return }
        switch mutation.stage {
        case .optimistic:
            let newWatchedCount = newlyWatchedCount(for: mutation.command, seasons: seasons, history: history)
            begin(PendingWrite(id: mutation.id, command: mutation.command, newWatchedCount: newWatchedCount, prior: shown))
        case let .committed(updated):
            let previousRecommended = me?.season
            // A write the page never drew (it opened mid-write) still reloads it.
            let drawn = pendingWrites.contains { $0.id == mutation.id }
            guard drawn ? settle(mutation.id, answer: updated) : pendingWrites.isEmpty else {
                if !drawn { deferredAnswer = updated }
                return
            }
            externalRefresh = Task { await refresh(after: updated, previousRecommended: previousRecommended) }
        case .reverted:
            let previousRecommended = me?.season
            if settle(mutation.id, answer: nil), let answer = takeDeferredAnswer() {
                externalRefresh = Task { await refresh(after: answer, previousRecommended: previousRecommended) }
            }
        }
    }

    // MARK: Writes in flight

    /// What the page draws: a write's snapshot from before it.
    private struct Shown {
        var me: SeriesMe?
        var seasons: [Int: Season]
        var history: SeriesHistory?
    }

    private struct PendingWrite {
        let id: UUID
        let command: SeriesMarkCommand
        let newWatchedCount: Int?
        /// The page as it was before this write.
        var prior: Shown
    }

    private var shown: Shown {
        Shown(me: me, seasons: seasons, history: history)
    }

    /// Draws a new write on frame 0 and keeps it pending until it answers.
    private func begin(_ write: PendingWrite) {
        pendingWrites.append(write)
        historyGeneration &+= 1
        draw(write)
    }

    /// Draws one write's optimistic change on what the page shows.
    private func draw(_ write: PendingWrite, meOnly: Bool = false) {
        let priorMe = me
        let nextEp = me?.remote.next.episode
        if var currentMe = me {
            SeriesMutations.apply(write.command, to: &currentMe, newWatchedCount: write.newWatchedCount)
            me = currentMe
        }
        guard !meOnly else { return }
        for (seasonNum, var season) in seasons {
            let ownsNext = ownsNextUp(seasonNum: seasonNum, priorMe: priorMe)
            SeriesMutations.apply(write.command, to: &season, nextEpisode: nextEp, ownsNextUp: ownsNext)
            seasons[seasonNum] = season
        }
        if var currentHistory = history {
            SeriesMutations.apply(write.command, to: &currentHistory, nextEpisode: nextEp)
            history = currentHistory
        }
    }

    /// A write answered (`answer`) or failed (nil). A failure is taken out
    /// from under the writes made after it: the page goes back to how it was
    /// before it and they are drawn again. An answer becomes the state they
    /// are drawn on. True when it was the last pending write, so the page
    /// reloads (`refresh`); with writes still pending, the last one does.
    private func settle(_ id: UUID, answer: SeriesMe?) -> Bool {
        guard model.phase == .signedIn,
              let index = pendingWrites.firstIndex(where: { $0.id == id }) else { return false }
        let write = pendingWrites.remove(at: index)
        historyGeneration &+= 1
        if let answer {
            deferredAnswer = answer
            me = answer
            redraw(from: index, meOnly: true)
        } else {
            me = write.prior.me
            seasons = write.prior.seasons
            history = write.prior.history
            redraw(from: index, meOnly: false)
        }
        return pendingWrites.isEmpty
    }

    /// Draws the writes from `index` on again, each keeping the page as it is before it.
    private func redraw(from index: Int, meOnly: Bool) {
        for position in pendingWrites.indices where position >= index {
            if meOnly {
                pendingWrites[position].prior.me = me
            } else {
                pendingWrites[position].prior = shown
            }
            draw(pendingWrites[position], meOnly: meOnly)
        }
    }

    private func takeDeferredAnswer() -> SeriesMe? {
        defer { deferredAnswer = nil }
        return deferredAnswer
    }

    /// Once no write is pending: the server's last answer, the season to
    /// show reloaded, and the history the page holds.
    private func refresh(after answer: SeriesMe, previousRecommended: Int?) async {
        deferredAnswer = nil
        guard model.phase == .signedIn else { return }
        me = answer
        fresh.removeAll()
        revision += 1

        // Follow the server's new UP NEXT season when the user hadn't manually
        // browsed away, or when they were on the previous UP NEXT season and
        // their edit moved UP NEXT to a different season (web parity).
        let shouldFollowUpdatedSeason = !userPickedSeason
            || selectedSeason == nil
            || selectedSeason == previousRecommended
        let targetSeason = shouldFollowUpdatedSeason ? answer.season : (selectedSeason ?? answer.season)

        // Evict cached non-target seasons so switching to another season later
        // never renders stale pre-edit tiles or season line pills.
        seasons = seasons.filter { $0.key == targetSeason }
        if targetSeason == answer.season {
            userPickedSeason = false
        }
        await select(season: targetSeason, revalidate: true)
        await reloadShownHistory()
    }

    /// Immediate frame-0 `Episode` with cross-season `previous`/`next` refs when
    /// adjacent seasons are cached or listed in `series.seasons`.
    public func seededEpisode(for target: Episode.Ref) -> Episode? {
        guard let currentSeason = seasons[target.seasonNumber] else { return nil }
        let regularOrder = (series?.seasons.map(\.number) ?? Array(seasons.keys.sorted())).filter { $0 > 0 }
        var prevOverride: Episode.Ref?
        var nextOverride: Episode.Ref?
        if target.seasonNumber > 0, let idx = regularOrder.firstIndex(of: target.seasonNumber) {
            if idx > 0 {
                let prevSeasonNum = regularOrder[idx - 1]
                if let lastEp = seasons[prevSeasonNum]?.line.last?.episodeNumber {
                    prevOverride = Episode.Ref(seasonNumber: prevSeasonNum, episodeNumber: lastEp)
                }
            }
            if idx + 1 < regularOrder.count {
                let nextSeasonNum = regularOrder[idx + 1]
                let firstEp = seasons[nextSeasonNum]?.line.first?.episodeNumber ?? 1
                nextOverride = Episode.Ref(seasonNumber: nextSeasonNum, episodeNumber: firstEp)
            }
        }
        return currentSeason.seededEpisode(for: target, previousOverride: prevOverride, nextOverride: nextOverride)
    }

    private func ownsNextUp(seasonNum: Int, priorMe: SeriesMe?) -> Bool {
        guard seasonNum > 0 else { return false }
        if let activeSeason = priorMe?.nextUp?.seasonNumber ?? priorMe?.season {
            return seasonNum <= activeSeason
        }
        return true
    }

    /// Loads (or refreshes) the full watch history across all regular
    /// seasons, painting the device's copy first. `force` reads past any read
    /// in flight. An answer to a read that started before a write is dropped:
    /// the page keeps what the write drew and reloads after it.
    @discardableResult
    public func loadHistory(force: Bool = false) async throws(LoadError) -> SeriesHistory {
        if !force, history == nil, let cached = model.stored(.seriesHistory(id)) {
            history = cached
            historyIsFresh = false
        }
        let generation = historyGeneration
        let loaded = try await model.load(.seriesHistory(id), joining: !force)
        guard generation == historyGeneration, pendingWrites.isEmpty else { return history ?? loaded }
        history = loaded
        historyIsFresh = true
        return loaded
    }

    /// The history fresh from the server for a press to plan its Undo from,
    /// without showing it (a shown one is reloaded after every write).
    public func freshHistory() async throws(LoadError) -> SeriesHistory {
        try await model.load(.seriesHistory(id), joining: false)
    }

    /// A member's page holds their history from the start, so a whole-series
    /// press plans from it at once.
    private func loadMembersHistory() async {
        guard model.phase == .signedIn else { return }
        _ = try? await loadHistory()
    }

    private func loadSeriesResult() async -> Result<Series, LoadError> {
        do { return .success(try await model.load(.series(id, region: region))) }
        catch { return .failure(error) }
    }

    /// Retries loading `/me` after a failure.
    public func retryMe() async {
        guard model.phase == .signedIn else { return }
        meFailed = false
        do {
            let loaded = try await model.load(.seriesMe(id, region: region))
            guard model.phase == .signedIn else { return }
            me = loaded
            meFailed = false
            model.recordSeriesMe(loaded, for: id)
            let number = (!userPickedSeason ? loaded.season : nil) ?? selectedSeason ?? series?.firstSeason
            if let number {
                await select(season: number, revalidate: true)
            }
        } catch {
            guard model.phase == .signedIn else { return }
            meFailed = (me == nil)
        }
    }

    private func loadMeIfSignedIn(_ signedIn: Bool) async -> Result<SeriesMe, LoadError>? {
        guard signedIn else { return nil }
        do { return .success(try await model.load(.seriesMe(id, region: region))) }
        catch { return .failure(error) }
    }

    private func select(season number: Int, revalidate: Bool) async {
        selectedSeason = number
        if fresh.contains(number), !revalidate { return }
        if seasons[number] == nil {
            seasons[number] = model.stored(Self.season(number, of: id, model: model))
        }
        failedSeasons.remove(number)
        do {
            seasons[number] = try await model.load(Self.season(number, of: id, model: model))
            fresh.insert(number)
        } catch {
            if seasons[number] == nil { failedSeasons.insert(number) }
        }
    }
}

/// Why a press's writes didn't all land.
public struct MarkingFailure: Error, Sendable, Equatable {
    public let error: LoadError
    /// True when an earlier write of the same press saved before this one failed.
    public let savedSome: Bool

    public init(error: LoadError, savedSome: Bool) {
        self.error = error
        self.savedSome = savedSome
    }

    /// The toast's words: the web's (`copy.ts`) partial or whole failure.
    public var message: String {
        savedSome ? MarkingCopy.partialMessage : MarkingCopy.errorMessage
    }
}

extension SeriesPage: MarkWriter {}
