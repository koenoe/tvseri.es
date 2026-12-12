import Artwork
import SwiftUI

/// What a poster row fetches ahead: only while the row is on screen, and only
/// the few posters past the last one showing. Home's stack builds every row
/// at launch and the series page builds Recommendations under the zoom, so
/// prefetching a whole row as it appeared fetched and decoded every row's
/// posters at once, competing with the screen being drawn.
///
/// Not observed: nothing here draws, so a scroll that moves the window never
/// runs a body.
@MainActor
final class RowPrefetch {
    /// Posters fetched past the last one showing: about one more screen of
    /// the row open wide (4.5 showing), two closed (2.4).
    nonisolated static let ahead = 4

    /// The tiles to fetch when the tile at `lastShown` is the last one
    /// showing in a row of `count`.
    nonisolated static func window(lastShown: Int, count: Int, ahead: Int = ahead) -> Range<Int> {
        let start = min(max(lastShown + 1, 0), count)
        return start..<min(start + ahead, count)
    }

    private let prefetcher = ArtworkPrefetcher()
    private var onScreen = false
    /// Before the row reports any, its first tile.
    private var lastShown = 0

    /// The row came on screen or left it (`onScrollVisibilityChange`).
    func rowShows(_ shows: Bool, addresses: [URL?], displayScale: CGFloat) {
        onScreen = shows
        fetch(addresses, displayScale: displayScale)
    }

    /// The row's tiles showing changed: their indices in the row.
    func tilesShow(_ indices: [Int], addresses: [URL?], displayScale: CGFloat) {
        guard let last = indices.max() else { return }
        lastShown = last
        fetch(addresses, displayScale: displayScale)
    }

    func stop() {
        prefetcher.stop()
    }

    private func fetch(_ addresses: [URL?], displayScale: CGFloat) {
        guard onScreen else { return }
        let urls = Self.window(lastShown: lastShown, count: addresses.count).compactMap { addresses[$0] }
        prefetcher.prefetch(urls, slot: .poster, displayScale: displayScale)
    }
}
