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
    /// True while a marking write is in flight.
    public private(set) var marking = false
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
    /// True while `apply(_:)` is dispatching through `AppModel` so `syncExternalMutation`
    /// ignores its own echoed mutation.
    @ObservationIgnored private var isApplyingOwnMutation = false
    /// Optimistic snapshot for an external mutation in flight.
    @ObservationIgnored private var externalSnapshots: [UUID: (me: SeriesMe?, seasons: [Int: Season], history: SeriesHistory?)] = [:]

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

        if let meResult {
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
        await select(season: number, revalidate: true)
    }

    /// Reloads `/me` and the current season when the user signs in or signs out mid-visit.
    public func reloadForPhaseChange() async {
        fresh.removeAll()
        history = nil
        if model.phase == .signedIn {
            me = model.stored(.seriesMe(id, region: region))
            meFailed = false
            do {
                let loaded = try await model.load(.seriesMe(id, region: region))
                me = loaded
                if selectedSeason == nil {
                    selectedSeason = loaded.season
                }
            } catch {
                meFailed = (me == nil)
            }
        } else {
            me = nil
            meFailed = false
        }
        if let number = selectedSeason ?? series?.firstSeason {
            await select(season: number, revalidate: true)
        }
    }

    /// Shows a season, loading it the first time.
    public func select(season number: Int) async {
        userPickedSeason = true
        await select(season: number, revalidate: false)
    }

    /// Sends a marking/list/pref mutation optimistically so chips, hero circles,
    /// eye pills, and progress update on frame 0, then reconciles with the
    /// server response (or rolls back cleanly on failure).
    @discardableResult
    public func apply(_ command: SeriesMarkCommand) async throws(LoadError) -> SeriesMe {
        let priorMe = me
        let priorSeasons = seasons
        let priorHistory = history
        let previousRecommended = priorMe?.season

        let nextEp = me?.remote.next.episode
        if var currentMe = me {
            SeriesMutations.apply(command, to: &currentMe)
            me = currentMe
        }
        for (seasonNum, var season) in seasons {
            let ownsNext = ownsNextUp(seasonNum: seasonNum, priorMe: priorMe)
            SeriesMutations.apply(command, to: &season, nextEpisode: nextEp, ownsNextUp: ownsNext)
            seasons[seasonNum] = season
        }
        if var currentHistory = history {
            SeriesMutations.apply(command, to: &currentHistory, nextEpisode: nextEp)
            history = currentHistory
        }

        marking = true
        isApplyingOwnMutation = true
        defer {
            marking = false
            isApplyingOwnMutation = false
        }

        do {
            let updated = try await model.applyMutation(id, region: region, command: command)
            me = updated
            model.recordSeriesMe(updated, for: id)
            fresh.removeAll()
            revision += 1

            // Follow the server's new UP NEXT season when the user hadn't manually
            // browsed away, or when they were on the previous UP NEXT season and
            // their edit moved UP NEXT to a different season (web parity).
            let shouldFollowUpdatedSeason = !userPickedSeason
                || selectedSeason == nil
                || selectedSeason == previousRecommended
            let targetSeason: Int? = if shouldFollowUpdatedSeason {
                updated.season
            } else {
                selectedSeason ?? updated.season
            }

            // Evict cached non-target seasons so switching to another season later
            // never renders stale pre-edit tiles or season line pills.
            if let targetSeason {
                seasons = seasons.filter { $0.key == targetSeason }
                if targetSeason == updated.season {
                    userPickedSeason = false
                }
                await select(season: targetSeason, revalidate: true)
            } else if let first = series?.firstSeason {
                seasons = seasons.filter { $0.key == first }
                await select(season: first, revalidate: true)
            }
            if history != nil {
                history = try? await model.load(.seriesHistory(id))
            }
            return updated
        } catch {
            me = priorMe
            seasons = priorSeasons
            history = priorHistory
            throw error
        }
    }

    /// Keeps this `SeriesPage` in instant lockstep when the same series is
    /// mutated from another surface (Home Continue Watching Remote, context
    /// menu, Watchlist capsule, etc.).
    public func syncExternalMutation(_ mutation: AppModel.SeriesMutation) {
        guard mutation.seriesID == id, !isApplyingOwnMutation else { return }
        switch mutation.stage {
        case .optimistic:
            externalSnapshots[mutation.id] = (me, seasons, history)
            let priorMeSnapshot = me
            let nextEp = me?.remote.next.episode
            if var currentMe = me {
                SeriesMutations.apply(mutation.command, to: &currentMe)
                me = currentMe
            }
            for (seasonNum, var season) in seasons {
                let ownsNext = ownsNextUp(seasonNum: seasonNum, priorMe: priorMeSnapshot)
                SeriesMutations.apply(mutation.command, to: &season, nextEpisode: nextEp, ownsNextUp: ownsNext)
                seasons[seasonNum] = season
            }
            if var currentHistory = history {
                SeriesMutations.apply(mutation.command, to: &currentHistory, nextEpisode: nextEp)
                history = currentHistory
            }
        case let .committed(updated):
            externalSnapshots.removeValue(forKey: mutation.id)
            let previousRecommended = me?.season
            me = updated
            fresh.removeAll()
            revision += 1
            let shouldFollow = !userPickedSeason || selectedSeason == nil || selectedSeason == previousRecommended
            let targetSeason = shouldFollow ? updated.season : (selectedSeason ?? updated.season)
            seasons = seasons.filter { $0.key == targetSeason }
            Task {
                await select(season: targetSeason, revalidate: true)
                if history != nil {
                    history = try? await model.load(.seriesHistory(id))
                }
            }
        case .reverted:
            if let prior = externalSnapshots.removeValue(forKey: mutation.id) {
                me = prior.me
                seasons = prior.seasons
                history = prior.history
            }
        }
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

    /// Loads (or refreshes) the full watch history across all regular seasons.
    @discardableResult
    public func loadHistory(force: Bool = false) async throws(LoadError) -> SeriesHistory {
        if !force, let cached = history ?? model.stored(.seriesHistory(id)) {
            history = cached
        }
        let freshHistory = try await model.load(.seriesHistory(id))
        history = freshHistory
        return freshHistory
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
            me = loaded
            if let number = selectedSeason ?? series?.firstSeason {
                await select(season: number, revalidate: true)
            }
        } catch {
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
