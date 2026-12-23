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
        await load(pictures + home.sections.flatMap(cards))
    }

    /// The pictures a card of its own draws: What to binge's, the stills',
    /// the Countdown's and What's on's.
    static func cards(_ section: Home.Section) -> [(String, DecodeSlot)] {
        var pictures = section.walls.flatMap(\.picks).flatMap { [($0.show.backdrop, DecodeSlot.card), ($0.show.poster, .card), ($0.show.logo, .logo)] }
        let shows = [section.stills?.show].compactMap(\.self) + (section.countdown?.items ?? []) + (section.whatsOn?.channels.map(\.show) ?? [])
        pictures += shows.flatMap { [($0.backdrop, DecodeSlot.card), ($0.backdrop, .hero), ($0.logo, .logo)] }
        if let stills = section.stills {
            pictures.append((stills.season.poster, .poster))
            pictures += stills.stills.map { ($0.image, DecodeSlot.still) }
        }
        return pictures
    }

    static func series(bright: Bool = false) async {
        guard let data = (bright ? DemoSeriesData.series(for: DemoSeriesData.brightArtID) : DemoSeriesData.series).data(using: .utf8),
              let series = try? JSONDecoder().decode(Series.self, from: data)
        else { return }
        await load([(series.art.backdrop, .hero), (series.art.backdrop, .ambient), (series.art.logo, .logo)])
    }

    /// A recorded page's first screen (`DemoRecordedSeries`): the hero, its
    /// title art, the service's tile and the cast's faces.
    static func recorded(_ answer: String) async {
        guard let series = try? JSONDecoder().decode(Series.self, from: Data(answer.utf8)) else { return }
        var pictures: [(String, DecodeSlot)] = [(series.art.backdrop, .hero), (series.art.backdrop, .ambient), (series.art.logo, .logo)]
        pictures += (series.cast?.faces ?? []).map { ($0.image, .face) }
        if let provider = series.provider { pictures.append((provider.logo, .icon)) }
        await load(pictures.filter { !$0.0.isEmpty })
    }

    /// Tulsa King (the boards' series) as the series snapshots draw it: the
    /// hero, the cast, season 1's wall, the recommendations, the credits'
    /// first faces and S04E01's sheet.
    static func tulsaKing() async {
        let decoder = JSONDecoder()
        guard let series = try? decoder.decode(Series.self, from: Data(DemoTulsaKingData.series.utf8)) else { return }
        var pictures: [(String, DecodeSlot)] = [(series.art.backdrop, .hero), (series.art.backdrop, .ambient), (series.art.logo, .logo)]
        pictures += (series.cast?.faces ?? []).map { ($0.image, .face) }
        pictures += series.recommendations.map { ($0.poster, .poster) }
        if let network = series.network { pictures.append((network.logo, .logo)) }
        if let provider = series.provider { pictures.append((provider.logo, .icon)) }
        for json in [DemoTulsaKingData.season1, DemoTulsaKingData.season4] {
            guard let season = try? decoder.decode(Season.self, from: Data(json.utf8)) else { continue }
            if let focus = season.focus { pictures.append((focus.episode.still, .card)) }
            pictures += season.open.map { ($0.still, .still) }
        }
        if let credits = try? decoder.decode(Credits.self, from: Data(DemoTulsaKingData.credits.utf8)) {
            pictures += credits.cast.prefix(20).map { ($0.image, .face) }
        }
        if let episode = try? decoder.decode(Episode.self, from: Data(DemoTulsaKingData.episodeS4E1.utf8)) {
            pictures += [(episode.still, .hero), (episode.still, .still), (episode.still, .card)]
            pictures += episode.credits.flatMap(\.people).map { ($0.image, .face) }
        }
        await load(pictures.filter { !$0.0.isEmpty })
    }

    /// Discover's first screen: every tile's art, wordmark and posters, and
    /// the shows' posters.
    static func discover() async {
        guard let hub = try? JSONDecoder().decode(Discover.self, from: Data(DemoDiscoverData.hub.utf8)) else { return }
        var pictures: [(String, DecodeSlot)] = hub.sections.flatMap(\.tiles).flatMap { tile -> [(String, DecodeSlot)] in
            [(tile.image, .card), (tile.image, .still), (tile.wordmark?.src ?? "", .logo)] + tile.posters.map { ($0, .poster) }
        }
        for section in hub.sections {
            switch section.body {
            case let .favourites(shows): pictures += shows.prefix(8).map { ($0.poster, .poster) }
            case let .goDeeper(cards): pictures += cards.flatMap { $0.shows.map { ($0.poster, .poster) } }
            case let .network(network):
                pictures += (network.essentials?.shows ?? []).map { ($0.poster, .poster) }
                pictures.append((network.essentials?.logo?.src ?? "", .logo))
            default: break
            }
        }
        await load(pictures.filter { !$0.0.isEmpty })
    }

    /// A landing's first screen: the Spotlight, its title art, the
    /// network's logo and the first sections' posters.
    static func landing(_ kind: LandingKind) async {
        guard let json = DemoDiscoverData.landing(kind.rawValue),
              let landing = try? JSONDecoder().decode(Landing.self, from: Data(json.utf8))
        else { return }
        var pictures: [(String, DecodeSlot)] = []
        if let spotlight = landing.hero.spotlight {
            pictures += [(spotlight.backdrop, .card), (spotlight.logo, .logo)]
        }
        if let logo = landing.hero.logo { pictures.append((logo.src, .logo)) }
        pictures += landing.sections.flatMap { section in
            let posters = section.shows.map(\.poster) + section.picks.map(\.show.poster) + (section.tabs.first?.shows.map(\.poster) ?? [])
            return posters.prefix(8).map { ($0, DecodeSlot.poster) } + section.landscape.map { ($0.backdrop, DecodeSlot.still) }
        }
        await load(pictures.filter { !$0.0.isEmpty })
    }

    /// The files the screens will ask for: each picture at its slot's TMDB
    /// size in every pose (`Picture.address`), at the simulator's scale.
    static func load(_ pictures: [(String, DecodeSlot)]) async {
        let scale = UITraitCollection.current.displayScale
        let poses: [Pose] = [.closed, .tall, .wide]
        let addresses = Set(poses.flatMap { pose in
            pictures.compactMap { Picture.address($0.0, slot: $0.1, pose: pose, displayScale: scale) }
        })
        await ArtworkCache.load(Array(addresses), timeout: .seconds(20))
    }
}
#endif
