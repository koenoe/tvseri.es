#if DEBUG
import Artwork
import Core
import Foundation
import UIKit

/// The pictures each snapshot screen draws from the demo stack, fetched into
/// the image cache before the snapshot (AppTests' PoseSnapshotTests).
enum SnapshotArtwork {
    static func home() async {
        guard let data = DemoHomeData.home.data(using: .utf8),
              let home = try? JSONDecoder().decode(Home.self, from: data)
        else { return }
        let pictures = home.sections.flatMap { section in
            // Every slide: the Spotlight variants draw each one's logo.
            section.items.prefix(section.kind == .spotlight ? 10 : 8).flatMap { tile -> [(String, DecodeSlot)] in
                [(tile.backdrop, .hero), (tile.backdrop, .ambient), (tile.backdrop, .still), (tile.backdrop, .card), (tile.logo, .logo), (tile.poster, .poster)]
            }
        }
        await load(pictures)
    }

    static func series(bright: Bool = false) async {
        guard let data = (bright ? DemoSeriesData.series(for: DemoSeriesData.brightArtID) : DemoSeriesData.series).data(using: .utf8),
              let series = try? JSONDecoder().decode(Series.self, from: data)
        else { return }
        await load([(series.art.backdrop, .hero), (series.art.backdrop, .ambient), (series.art.logo, .logo)])
    }

    /// The files the screens will ask for: each picture at its slot's TMDB
    /// size (`Picture.address`), at the simulator's scale.
    private static func load(_ pictures: [(String, DecodeSlot)]) async {
        let scale = UITraitCollection.current.displayScale
        let addresses = Set(pictures.compactMap { Picture.address($0.0, slot: $0.1, displayScale: scale) })
        await ArtworkCache.load(Array(addresses), timeout: .seconds(20))
    }
}
#endif
