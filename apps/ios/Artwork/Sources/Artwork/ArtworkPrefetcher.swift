import Kingfisher
import UIKit

/// Fetches pictures before they scroll in (a season's stills, a row of
/// posters), decoded at their slot's size (`DecodeSlot`), the same as
/// `RemoteImage` asks for, so the cached decode is the one the tile draws.
@MainActor
public final class ArtworkPrefetcher {
    private var running: ImagePrefetcher?

    public init() {}

    /// Starts fetching `urls` for `slot`, replacing the last batch. The URLs
    /// must be the ones the tiles will draw (already sized for the slot).
    public func prefetch(_ urls: [URL], slot: DecodeSlot, displayScale: CGFloat) {
        running?.stop()
        guard !urls.isEmpty else { return }
        let prefetcher = ImagePrefetcher(
            urls: urls,
            options: [
                .processor(slot.processor),
                .scaleFactor(slot.scale(on: displayScale)),
                .backgroundDecode,
            ]
        )
        prefetcher.maxConcurrentDownloads = 3
        prefetcher.start()
        running = prefetcher
    }

    public func stop() {
        running?.stop()
        running = nil
    }
}
