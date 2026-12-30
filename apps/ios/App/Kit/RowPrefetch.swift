import Artwork
import SwiftUI

extension EnvironmentValues {
    /// Home lays out all its rows at once. Give the nearest rows first turn.
    @Entry var homeRowIndex: Int? = nil
}

struct RowPictures<ID: Hashable & Sendable>: Equatable {
    struct Source: Equatable {
        let url: String
        let slot: DecodeSlot

        init(_ url: String, _ slot: DecodeSlot) {
            self.url = url
            self.slot = slot
        }
    }

    let ids: [ID]
    let tiles: [[Source]]

    init<Item: Identifiable>(_ items: [Item], pictures: (Item) -> [Source]) where Item.ID == ID {
        ids = items.map(\.id)
        tiles = items.map(pictures)
    }

    private init() {
        ids = []
        tiles = []
    }
}

extension RowPictures where ID == Int {
    static var none: Self { Self() }
}

/// Scrolling changes the work queue without invalidating any view.
@MainActor
final class RowPrefetch {
    /// Tiles fetched past the last one showing: about one more screen of
    /// the row open wide (4.5 showing), two closed (2.4).
    nonisolated static let ahead = 4

    /// The tiles to fetch when the tile at `lastShown` is the last one
    /// showing in a row of `count`.
    nonisolated static func window(lastShown: Int, count: Int) -> Range<Int> {
        let start = min(max(lastShown + 1, 0), count)
        return start..<min(start + ahead, count)
    }

    private static var pending: [RowPrefetch] = []
    private static var active: Set<ArtworkWarmItem> = []
    private static var scheduled = false

    private var work: [ArtworkWarmItem] = []
    private var priority = 0
    private var scale: CGFloat = 1
    var showing = false
    var lastShown = 0

    func stop() {
        Self.pending.removeAll { $0 === self }
        work.removeAll()
    }

    func update<ID>(_ pictures: RowPictures<ID>, pose: Pose, scale: CGFloat, homeIndex: Int?) {
        stop()
        guard showing || homeIndex != nil else { return }
        self.scale = scale
        priority = showing ? -1 : (homeIndex ?? 0)
        let range = Self.window(lastShown: showing ? lastShown : -1, count: pictures.tiles.count)
        for tile in pictures.tiles[range] {
            for source in tile {
                guard let url = Picture.address(source.url, slot: source.slot, pose: pose, displayScale: scale),
                      !ArtworkCache.isInMemory(url, slot: source.slot) else { continue }
                work.append(ArtworkWarmItem(url: url, slot: source.slot))
            }
        }
        guard !work.isEmpty else { return }
        Self.pending.append(self)
        // Rank the rows mounted together before starting the first batch.
        guard !Self.scheduled else { return }
        Self.scheduled = true
        Task(priority: .utility) {
            Self.scheduled = false
            Self.drain()
        }
    }

    /// One limit for the whole feed. A row leaving the window drops queued
    /// work without cancelling a read a visible picture may already share.
    private static func drain() {
        while active.count < 3, let row = pending.min(by: { $0.priority < $1.priority }) {
            let item = row.work.removeFirst()
            let scale = row.scale
            if row.work.isEmpty { row.stop() }
            guard active.insert(item).inserted else { continue }
            Task(priority: .utility) {
                _ = await ArtworkCache.decoded(item.url, slot: item.slot, displayScale: scale, prefetch: true)
                active.remove(item)
                drain()
            }
        }
    }
}
