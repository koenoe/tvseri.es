import Kingfisher
import UIKit

/// Fetches pictures before they scroll in (a season's stills, a row of
/// posters), decoded at the size `RemoteImage` will ask for, so the cached
/// decode is the one the tile draws.
@MainActor
public final class ArtworkPrefetcher {
    private var running: ImagePrefetcher?

    public init() {}

    /// Starts fetching `urls` drawn at `size`, replacing the last batch.
    public func prefetch(_ urls: [URL], drawnAt size: CGSize, scale: CGFloat) {
        running?.stop()
        guard let decode = DecodeSize(size), !urls.isEmpty else { return }
        let prefetcher = ImagePrefetcher(
            urls: urls,
            options: [
                .processor(DownsamplingImageProcessor(size: decode.size)),
                .scaleFactor(scale),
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
