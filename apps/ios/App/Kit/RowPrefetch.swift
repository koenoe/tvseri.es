import Artwork
import SwiftUI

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
    /// About a screen on either side open wide, two closed.
    nonisolated static let ahead = 4

    /// A reversal can expose a tile just evicted from memory. Give both
    /// neighbours a turn before looking any farther ahead.
    nonisolated static func window(showing: ClosedRange<Int>, count: Int) -> [Int] {
        var indices: [Int] = []
        for distance in 1...ahead {
            let next = showing.upperBound + distance
            let previous = showing.lowerBound - distance
            if next < count { indices.append(next) }
            if (0..<count).contains(previous) { indices.append(previous) }
        }
        return indices
    }

    private static var pending: [RowPrefetch] = []
    private static var active: Set<ArtworkWarmItem> = []

    private var work: [ArtworkWarmItem] = []
    private var scale: CGFloat = 1
    var showing = false
    var visibleTiles = 0...0

    func stop() {
        Self.pending.removeAll { $0 === self }
        work.removeAll()
    }

    func update<ID>(_ pictures: RowPictures<ID>, pose: Pose, scale: CGFloat) {
        stop()
        guard showing else { return }
        self.scale = scale
        for index in Self.window(showing: visibleTiles, count: pictures.tiles.count) {
            for source in pictures.tiles[index] {
                guard let url = Picture.address(source.url, slot: source.slot, pose: pose, displayScale: scale),
                      !ArtworkCache.isInMemory(url, slot: source.slot) else { continue }
                work.append(ArtworkWarmItem(url: url, slot: source.slot))
            }
        }
        guard !work.isEmpty else { return }
        Self.pending.append(self)
        Self.drain()
    }

    /// One limit for the whole feed. A row leaving the window drops queued
    /// work without cancelling a read a visible picture may already share.
    private static func drain() {
        while active.count < 3, let row = pending.first {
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
