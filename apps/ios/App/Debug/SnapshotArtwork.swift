#if DEBUG
import Artwork
import Core
import Foundation

/// The pictures each snapshot screen draws from the demo stack, fetched into
/// the image cache before the snapshot (AppTests' PoseSnapshotTests).
enum SnapshotArtwork {
    static func home() async {
        guard let data = DemoHomeData.home.data(using: .utf8),
              let home = try? JSONDecoder().decode(Home.self, from: data)
        else { return }
        let urls = home.sections.flatMap { section in
            section.items.prefix(section.kind == .spotlight ? 3 : 8).flatMap { tile in
                [tile.backdrop, HeroShade.ambientSource(tile.backdrop), tile.logo, tile.poster]
            }
        }
        await load(urls)
    }

    static func series() async {
        guard let data = DemoSeriesData.series.data(using: .utf8),
              let series = try? JSONDecoder().decode(Series.self, from: data)
        else { return }
        await load([series.art.backdrop, HeroShade.ambientSource(series.art.backdrop), series.art.logo])
    }

    static func search() async {
        guard let data = DemoSearchData.results.data(using: .utf8),
              let results = try? JSONDecoder().decode(SearchResults.self, from: data)
        else { return }
        await load(results.series.map(\.poster) + results.people.map(\.image))
    }

    private static func load(_ urls: [String]) async {
        let unique = Array(Set(urls.filter { !$0.isEmpty })).compactMap(URL.init(string:))
        await ArtworkCache.load(unique, timeout: .seconds(20))
    }
}
#endif
