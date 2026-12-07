import Observation

/// One series page: the series and the season its wall shows, each painted
/// from the device first and then revalidated. Signed out it never asks for
/// the viewer's parts; with a session the season answer carries their marks.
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
        if let series, let first = series.firstSeason {
            selectedSeason = first
            seasons[first] = model.stored(Self.season(first, of: id, model: model))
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

    /// Loads the series, then the season the wall opens on.
    public func load() async {
        do {
            series = try await model.load(.series(id, region: region))
            failure = nil
        } catch {
            if series == nil || error == .api(.notFound) {
                series = nil
                failure = error == .api(.notFound) ? .notFound : .unavailable
                return
            }
        }
        guard let series else { return }
        let number = selectedSeason ?? series.firstSeason
        guard let number else { return }
        await select(season: number, revalidate: true)
    }

    /// Shows a season, loading it the first time.
    public func select(season number: Int) async {
        await select(season: number, revalidate: false)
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
