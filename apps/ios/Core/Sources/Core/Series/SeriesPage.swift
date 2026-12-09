import Foundation
import Observation

/// One series page: the series, and which season its wall shows. The
/// member's parts (`me`, the seasons with their marks, the history) are the
/// store's (`SeriesStore`), so a mark from any screen shows here at once;
/// the page loads them into it, painted from the device first and then
/// revalidated. Signed out it never asks for the viewer's parts.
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
    /// True when signed in and `/me` failed to load with no cached snapshot.
    public private(set) var meFailed = false
    /// True once the server answered `history` on this visit; false while
    /// it is the device's copy from before.
    public private(set) var historyIsFresh = false
    public private(set) var failure: Failure?
    /// The season the member picked from the menu; until then the wall
    /// follows Up next (`me.season`).
    private var pickedSeason: Int?
    /// Seasons whose read failed with nothing kept.
    public private(set) var failedSeasons: Set<Int> = []

    /// The series in the store: what every screen draws of it.
    public let entry: SeriesEntry
    @ObservationIgnored private let model: AppModel
    /// Seasons answered by the server on this visit.
    @ObservationIgnored private var fresh: Set<Int> = []

    public init(id: Int, region: String, model: AppModel) {
        self.id = id
        self.region = region
        self.model = model
        entry = model.seriesStore.entry(id)
        entry.region = region
        series = model.stored(.series(id, region: region))
        if model.phase == .signedIn {
            model.seriesStore.seed(id, me: model.stored(.seriesMe(id, region: region)))
        }
        if let number = selectedSeason {
            model.seriesStore.seed(id, season: model.stored(Self.season(number, of: id, model: model)), number: number)
        }
    }

    // MARK: What the page draws

    /// The signed-in member's state for this series; nil signed out or before it loads.
    public var me: SeriesMe? { model.phase == .signedIn ? entry.me : nil }
    public var seasons: [Int: Season] { entry.seasons }
    /// Full watch history across regular seasons, for Watch history and "I'm up to…".
    public var history: SeriesHistory? { model.phase == .signedIn ? entry.history : nil }
    /// True while a whole-series or whole-season press writes.
    public var busyScope: Bool { entry.busyScope }

    public var selectedSeason: Int? {
        pickedSeason ?? me?.season ?? series?.firstSeason
    }

    /// The selected season's answer.
    public var season: Season? {
        selectedSeason.flatMap { seasons[$0] }
    }

    /// Nothing writes against a guessed state (the web's `refuseUnavailable`).
    public var canWrite: Bool { !meFailed }

    public func isSaving(_ plan: MarkPlan) -> Bool { entry.isSaving(plan) }

    /// A member's season carries their marks; a visitor's is everyone's.
    private static func season(_ number: Int, of series: Int, model: AppModel) -> Screen<Season> {
        model.phase == .signedIn ? .memberSeason(number, of: series) : .season(number, of: series)
    }

    // MARK: Loads

    /// Loads the series (and `/me` in parallel when signed in), then the season the wall opens on.
    public func load() async {
        let signedIn = model.phase == .signedIn
        if !signedIn {
            meFailed = false
            historyIsFresh = false
        }

        async let seriesTask: Result<Series, LoadError> = loadSeriesResult()
        async let meTask: Bool = loadMe(signedIn)

        let seriesResult = await seriesTask
        let meLoaded = await meTask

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
        if model.phase == .signedIn {
            meFailed = !meLoaded && entry.me == nil
        } else {
            meFailed = false
            historyIsFresh = false
        }

        guard let number = selectedSeason else { return }
        async let historyLoad: Void = loadMembersHistory()
        await select(season: number, revalidate: true)
        await historyLoad
    }

    /// Reloads `/me` and the current season when the user signs in or out mid-visit.
    public func reloadForPhaseChange() async {
        fresh.removeAll()
        historyIsFresh = false
        meFailed = false
        if model.phase == .signedIn {
            model.seriesStore.seed(id, me: model.stored(.seriesMe(id, region: region)))
            let loaded = await loadMe(true)
            guard model.phase == .signedIn else { return }
            meFailed = !loaded && entry.me == nil
        }
        async let historyLoad: Void = loadMembersHistory()
        if let number = selectedSeason {
            await select(season: number, revalidate: true)
        }
        await historyLoad
    }

    /// Shows a season, loading it the first time.
    public func select(season number: Int) async {
        pickedSeason = number
        await select(season: number, revalidate: false)
    }

    /// Retries loading `/me` after a failure.
    public func retryMe() async {
        guard model.phase == .signedIn else { return }
        meFailed = false
        let loaded = await loadMe(true)
        guard model.phase == .signedIn else { return }
        meFailed = !loaded && entry.me == nil
        if let number = selectedSeason {
            await select(season: number, revalidate: true)
        }
    }

    /// Loads (or refreshes) the full watch history across all regular
    /// seasons, painting the device's copy first. `force` reads past any
    /// read in flight. An answer to a read that started before a write is
    /// dropped by the store: it keeps what the write drew.
    @discardableResult
    public func loadHistory(force: Bool = false) async throws(LoadError) -> SeriesHistory {
        if !force, entry.history == nil, let cached = model.stored(.seriesHistory(id)) {
            model.seriesStore.seed(id, history: cached)
            historyIsFresh = false
        }
        let stamp = entry.readStamp
        let loaded = try await model.load(.seriesHistory(id), joining: !force)
        // Refused when a write landed meanwhile: the history the store draws
        // holds it, and is no fresher than before.
        if model.seriesStore.receive(id, history: loaded, stamp: stamp) {
            historyIsFresh = true
        }
        return entry.history ?? loaded
    }

    // MARK: Writes

    /// Runs a press through the store. When it moves Up next to another
    /// season while the wall showed the old one, the wall follows (the web's).
    @discardableResult
    public func press(_ plan: MarkPlan) async -> SeriesStore.PressResult {
        let previous = me?.season
        let result = await model.seriesStore.press(id, plan)
        if pickedSeason != nil, pickedSeason == previous, me?.season != previous {
            pickedSeason = nil
        }
        if let number = selectedSeason, seasons[number] == nil {
            await select(season: number, revalidate: false)
        }
        return result
    }

    /// Posts an Undo the server answered.
    @discardableResult
    public func undo(_ commands: [SeriesMarkCommand]) async -> SeriesStore.PressResult {
        await model.seriesStore.undo(id, commands)
    }

    /// Immediate frame-0 `Episode` with cross-season `previous`/`next` refs when
    /// adjacent seasons are cached or listed in `series.seasons`.
    public func seededEpisode(for target: Episode.Ref) -> Episode? {
        guard let currentSeason = seasons[target.seasonNumber] else { return nil }
        let regularOrder = (series?.seasons.map(\.number) ?? Array(seasons.keys.sorted())).filter { $0 > 0 }
        var previous: Episode.Ref?
        var next: Episode.Ref?
        if target.seasonNumber > 0, let index = regularOrder.firstIndex(of: target.seasonNumber) {
            if index > 0 {
                let number = regularOrder[index - 1]
                if let last = seasons[number]?.line.last?.episodeNumber {
                    previous = Episode.Ref(seasonNumber: number, episodeNumber: last)
                }
            }
            if index + 1 < regularOrder.count {
                let number = regularOrder[index + 1]
                next = Episode.Ref(seasonNumber: number, episodeNumber: seasons[number]?.line.first?.episodeNumber ?? 1)
            }
        }
        return currentSeason.seededEpisode(for: target, previousOverride: previous, nextOverride: next)
    }

    // MARK: Private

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

    /// Reads `/me` into the store; false when it failed.
    private func loadMe(_ signedIn: Bool) async -> Bool {
        guard signedIn else { return true }
        let stamp = entry.readStamp
        do {
            let loaded = try await model.load(.seriesMe(id, region: region))
            guard model.phase == .signedIn else { return true }
            // A refused read leaves the store's (newer) one, or owes a read.
            return model.seriesStore.receive(id, me: loaded, stamp: stamp) || entry.me != nil
        } catch {
            return false
        }
    }

    private func select(season number: Int, revalidate: Bool) async {
        if fresh.contains(number), !revalidate { return }
        if seasons[number] == nil {
            model.seriesStore.seed(id, season: model.stored(Self.season(number, of: id, model: model)), number: number)
        }
        failedSeasons.remove(number)
        let stamp = entry.readStamp
        do {
            let loaded = try await model.load(Self.season(number, of: id, model: model))
            // Refused when a write landed meanwhile: the store reads it again
            // once the writes go quiet, so it isn't fresh yet.
            if model.seriesStore.receive(id, season: loaded, number: number, stamp: stamp) {
                fresh.insert(number)
            }
        } catch {
            if seasons[number] == nil { failedSeasons.insert(number) }
        }
    }
}

/// Why a press's writes didn't all land.
extension SeriesStore.PressResult {
    /// The error toast's words: the web's (`copy.ts`) partial or whole failure.
    public var failureMessage: String? {
        guard case let .failed(savedSome) = outcome else { return nil }
        return savedSome ? MarkingCopy.partialMessage : MarkingCopy.errorMessage
    }
}
