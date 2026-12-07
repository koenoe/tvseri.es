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

    public init(id: Int, region: String, model: AppModel) {
        self.id = id
        self.region = region
        self.model = model
        series = model.stored(.series(id, region: region))
        if model.phase == .signedIn {
            me = model.stored(.seriesMe(id))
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
            history = nil
        }

        async let seriesTask: Result<Series, LoadError> = loadSeriesResult()
        async let meTask: SeriesMe? = loadMeIfSignedIn(signedIn)

        let seriesResult = await seriesTask
        let loadedMe = await meTask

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

        if signedIn, let loadedMe {
            me = loadedMe
        }

        guard let series else { return }
        let number = selectedSeason ?? me?.season ?? series.firstSeason
        guard let number else { return }
        await select(season: number, revalidate: true)
    }

    /// Reloads `/me` and the current season when the user signs in or signs out mid-visit.
    public func reloadForPhaseChange() async {
        fresh.removeAll()
        history = nil
        if model.phase == .signedIn {
            me = model.stored(.seriesMe(id))
            if let loaded = try? await model.load(.seriesMe(id)) {
                me = loaded
                if selectedSeason == nil {
                    selectedSeason = loaded.season
                }
            }
        } else {
            me = nil
        }
        if let number = selectedSeason ?? series?.firstSeason {
            await select(season: number, revalidate: true)
        }
    }

    /// Shows a season, loading it the first time.
    public func select(season number: Int) async {
        await select(season: number, revalidate: false)
    }

    /// Sends a marking/list/pref mutation and reconciles `me` and the active season live.
    @discardableResult
    public func apply(_ command: SeriesMarkCommand) async throws(LoadError) -> SeriesMe {
        marking = true
        defer { marking = false }
        let updated = try await model.markSeries(id, region: region, command: command)
        me = updated
        fresh.removeAll()
        revision += 1
        if let number = selectedSeason ?? series?.firstSeason {
            await select(season: number, revalidate: true)
        }
        if history != nil {
            history = try? await model.load(.seriesHistory(id))
        }
        return updated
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

    private func loadMeIfSignedIn(_ signedIn: Bool) async -> SeriesMe? {
        guard signedIn else { return nil }
        return try? await model.load(.seriesMe(id))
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
