import CoreGraphics
import Foundation
import Kingfisher

/// A URL paired with its target `DecodeSlot` for background memory prewarming.
public struct ArtworkWarmItem: Hashable, Sendable {
    public let url: URL
    public let slot: DecodeSlot

    public init(url: URL, slot: DecodeSlot) {
        self.url = url
        self.slot = slot
    }
}

/// Waits until pictures are downloaded into the cache, so a snapshot can be
/// taken once its art is there rather than after a guessed delay.
public enum ArtworkCache {
    /// Fetches `urls` (already cached ones finish at once) and returns when
    /// all are done or `timeout` has passed, whichever comes first.
    public static func load(_ urls: [URL], timeout: Duration) async {
        guard !urls.isEmpty else { return }
        await withTaskGroup(of: Void.self) { group in
            group.addTask {
                await withTaskGroup(of: Void.self) { downloads in
                    for url in urls {
                        downloads.addTask {
                            _ = try? await KingfisherManager.shared.retrieveImage(with: url)
                        }
                    }
                }
            }
            group.addTask {
                try? await Task.sleep(for: timeout)
            }
            await group.next()
            group.cancelAll()
        }
    }

    /// Downloads and decodes `items` into Kingfisher's memory and disk caches
    /// using each item's exact `DecodeSlot` processor, bounded by `timeout`.
    public static func warm(_ items: [ArtworkWarmItem], displayScale: CGFloat, timeout: Duration) async {
        guard !items.isEmpty, timeout > .zero else { return }
        var seen = Set<ArtworkWarmItem>()
        let unique = items.filter { seen.insert($0).inserted }
        await withTaskGroup(of: Void.self) { group in
            group.addTask {
                await withTaskGroup(of: Void.self) { downloads in
                    for item in unique {
                        downloads.addTask {
                            let options: KingfisherOptionsInfo = [
                                .processor(item.slot.processor),
                                .scaleFactor(item.slot.scale(on: displayScale)),
                                .backgroundDecode,
                            ]
                            _ = try? await KingfisherManager.shared.retrieveImage(with: item.url, options: options)
                        }
                    }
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
