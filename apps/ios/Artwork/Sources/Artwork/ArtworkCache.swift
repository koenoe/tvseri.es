import CoreGraphics
import Foundation
import Kingfisher
import UIKit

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

    /// The slot's decode of `url`, as `RemoteImage` draws it: the memory
    /// cache's copy when it's there, else fetched and decoded the same way,
    /// so a bake built on it never decodes the picture a second time.
    public static func decoded(_ url: URL, slot: DecodeSlot, displayScale: CGFloat) async -> CGImage? {
        let options: KingfisherOptionsInfo = [
            .processor(slot.processor),
            .scaleFactor(slot.scale(on: displayScale)),
            .backgroundDecode,
        ]
        return try? await KingfisherManager.shared.retrieveImage(with: url, options: options).image.cgImage
    }

    /// A picture the app made from others (a frosted-glass bake), kept in
    /// the pictures' own memory cache: one budget, emptied by the same
    /// memory warning. Never on disk; a bake is cheaper than a read.
    public static func storeMade(_ image: CGImage, forKey key: String) {
        ImageCache.default.store(UIImage(cgImage: image), forKey: madeKey(key), toDisk: false)
    }

    /// A made picture (`storeMade`), if it's still in memory.
    public static func made(forKey key: String) -> CGImage? {
        ImageCache.default.retrieveImageInMemoryCache(forKey: madeKey(key))?.cgImage
    }

    private static func madeKey(_ key: String) -> String {
        "es.tvseri.made:\(key)"
    }

    /// The slot's decode of `url`, if it's in memory: for a bake small
    /// enough to make on the spot (`HeroVeil`).
    public static func inMemory(_ url: URL, slot: DecodeSlot) -> CGImage? {
        ImageCache.default.retrieveImageInMemoryCache(forKey: url.absoluteString, options: [.processor(slot.processor)])?.cgImage
    }

    /// Whether the slot's decode of `url` is in memory, so `RemoteImage`
    /// draws it at once without fading.
    public static func isInMemory(_ url: URL, slot: DecodeSlot) -> Bool {
        ImageCache.default.imageCachedType(forKey: url.absoluteString, processorIdentifier: slot.processor.identifier) == .memory
    }

    #if DEBUG
    /// Puts `data` in the memory cache as `url`'s decode for `slot`, through
    /// the slot's own processor, so a snapshot draws a fixed picture offline.
    public static func seed(_ data: Data, as url: URL, slot: DecodeSlot, displayScale: CGFloat) {
        let options = KingfisherParsedOptionsInfo([
            .processor(slot.processor),
            .scaleFactor(slot.scale(on: displayScale)),
        ])
        guard let image = slot.processor.process(item: .data(data), options: options) else { return }
        ImageCache.default.store(image, forKey: url.absoluteString, options: options, toDisk: false)
    }
    #endif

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
