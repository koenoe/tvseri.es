import Kingfisher
import UIKit

/// Fetches pictures just before they scroll in (the next few posters of a
/// row), decoded at their slot's size (`DecodeSlot`) as `RemoteImage` asks
/// for them, into memory: a file already on disk is decoded off the main
/// thread here, so the tile draws it on its first frame rather than reading
/// and decoding it while the row moves.
@MainActor
public final class ArtworkPrefetcher {
    private var running: [ImagePrefetcher] = []
    private var asked: Set<URL> = []

    public init() {}

    /// Starts fetching those of `urls` not asked for since the last `stop()`;
    /// earlier batches keep going, so a window sliding along a row never
    /// cancels a download it still wants. The URLs must be the ones the tiles
    /// will draw (already sized for the slot).
    public func prefetch(_ urls: [URL], slot: DecodeSlot, displayScale: CGFloat) {
        let fresh = urls.filter { asked.insert($0).inserted }
        guard !fresh.isEmpty else { return }
        // ImagePrefetcher makes its own manager. Respect the same disk store
        // as the views, including a demo's empty cache.
        let options = slot.options(on: displayScale) + [.targetCache(KingfisherManager.shared.cache), .alsoPrefetchToMemory]
        let prefetcher = ImagePrefetcher(urls: fresh, options: options)
        prefetcher.maxConcurrentDownloads = 3
        prefetcher.start()
        running.append(prefetcher)
    }

    public func stop() {
        running.forEach { $0.stop() }
        running = []
        asked = []
    }
}
