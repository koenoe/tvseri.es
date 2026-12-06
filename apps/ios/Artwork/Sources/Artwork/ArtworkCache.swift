import Foundation
import Kingfisher

/// Waits until pictures are downloaded into the cache, so a snapshot can be
/// taken once its art is there rather than after a guessed delay.
public enum ArtworkCache {
    /// Fetches `urls` (already cached ones finish at once) and returns when
    /// all are done or `timeout` has passed, whichever comes first.
    @MainActor
    public static func load(_ urls: [URL], timeout: Duration) async {
        guard !urls.isEmpty else { return }
        await withTaskGroup(of: Void.self) { group in
            group.addTask { @MainActor in
                await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
                    let prefetcher = ImagePrefetcher(urls: urls) { _, _, _ in
                        continuation.resume()
                    }
                    prefetcher.maxConcurrentDownloads = 6
                    prefetcher.start()
                }
            }
            group.addTask {
                try? await Task.sleep(for: timeout)
            }
            await group.next()
            group.cancelAll()
        }
    }
}
